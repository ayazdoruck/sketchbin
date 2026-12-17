# Sketchbin — Rendering Engine

## 1. Technology choice: Canvas 2D

Sketchbin renders the scene to a single `<canvas>` element using the Canvas 2D
API, redrawn imperatively on every relevant state change — it does not keep a
persistent per-element DOM/SVG node tree. See `technical-decisions.md` §1 for
the full Canvas-vs-SVG comparison.

## 2. Coordinate systems

Two coordinate spaces exist, converted via `engine/geometry/viewport.ts`:

- **Scene space** — fixed world coordinates. All element geometry
  (`x, y, width, height, points`) is stored in scene space and is unaffected by
  zoom or scroll.
- **Screen space** — CSS pixels within the `<canvas>` element.

```
screen = (scene + { scrollX, scrollY }) * zoom
scene   = screen / zoom - { scrollX, scrollY }
```

`viewport = { scrollX, scrollY, zoom }` lives in `uiStore` (not per-element), so
panning/zooming never touches element data.

## 3. The render loop

`engine/render/sceneRenderer.ts#renderScene(canvas, options)` is a pure
function: given a canvas element and a plain options object (elements, order,
selection, viewport, theme, grid flag, image cache, in-progress marquee rect),
it draws one complete frame. It is called from a `useEffect` in `CanvasStage`
whose dependency array covers everything that can change what's on screen;
React's effect scheduling (plus the fact that each dependency is a cheap
primitive or a small object from a Zustand selector) keeps this to one redraw
per actual change, not per React render.

Per frame, `renderScene`:
1. Resizes the backing canvas buffer to `clientWidth/Height * devicePixelRatio`
   only when it actually changed (avoids clearing the canvas unnecessarily).
2. Fills the theme-appropriate background and, if enabled, a dot/line grid.
3. Applies the viewport transform (`ctx.translate` + `ctx.scale`) once, then
   paints every element in `elementOrder` in a single pass — scene-space
   coordinates go straight into Canvas calls with no manual per-element screen
   conversion.
4. Paints the selection overlay (bounding box, resize handles, rotation handle)
   and any in-progress marquee rectangle on top.
5. Skips the element currently being text-edited (`editingTextId`), since that
   element's live content is instead shown by the DOM `<textarea>` overlay —
   this avoids the editor and the canvas rendering two slightly different
   versions of the same text mid-edit.

## 4. Per-element rendering (`shapeRenderers.ts`)

Each element type has a dedicated draw function. All of them wrap their drawing
in `withElementTransform`, which applies `ctx.translate/rotate/translate` around
the element's center for non-zero `angle` — meaning every shape, including
rotated ones, is drawn in its own unrotated local coordinates and rotation is
"free" from the canvas transform rather than hand-computed per vertex.

Each shape branches on `roughness` near the top of its draw function:

- **`roughness: 'clean'`** — plain, precise Canvas 2D paths: the native
  rounded-rect path for rectangles, `ctx.ellipse` for ellipses, a fixed vertex
  polygon for diamonds/triangles/stars (`geometry/polygonShapes.ts`), a direct
  `moveTo`/`lineTo` path for lines/arrows. Fill for non-solid `fillStyle`s is a
  diagonal hachure (optionally cross-hatched), drawn by clipping to the
  shape's path and stroking parallel lines across its bounds
  (`sketchy.ts#fillHachure`).
- **`roughness: 'sketchy'`** — delegated to RoughJS (see §5 below): a
  rounded-rect SVG path string for rectangles (via `rc.path`, since RoughJS has
  no built-in rounded-rectangle primitive), `rc.ellipse`, and `rc.polygon` for
  diamonds/triangles/stars (all three share one `drawPolygonShape` helper,
  differing only in which vertex list they pass in), and `rc.linearPath` for
  lines/arrows.

Arrowheads are drawn separately from the line/arrow body in either case — a
small open or filled triangle/dot at the relevant end, roughened with RoughJS
too (`rc.polygon`/`rc.circle`/`rc.linearPath`) when `roughness: 'sketchy'`.

**Draw (freehand)** is always rendered as a smooth quadratic-curve-through-
midpoints path, regardless of `roughness` — it is not run through RoughJS,
since a freehand stroke is already hand-drawn by construction (it traces the
user's actual pointer path); adding procedural wobble on top of real,
already-organic input would not improve it.

**Text** — `ctx.fillText` per line, honoring `textAlign` anchoring.
**Image** — `ctx.drawImage` from a decoded `HTMLImageElement` kept in an
in-memory cache keyed by `fileId` (loaded lazily from IndexedDB the first
time an image element is seen; see `CanvasStage`'s image-loading effect). A
dashed placeholder rectangle is drawn while the bitmap is still loading.

## 5. The "sketchy" hand-drawn style: RoughJS

`engine/render/roughOptions.ts` maps an element's own style fields to a
[RoughJS](https://roughjs.com) `Options` object:

- `strokeColor`/`strokeWidth` → `stroke`/`strokeWidth`.
- `strokeStyle` (`dashed`/`dotted`) → `strokeLineDash`.
- `backgroundColor`/`fillStyle` → `fill`/`fillStyle` (RoughJS's `'hachure'`,
  `'cross-hatch'`, and `'solid'` values match Sketchbin's own fill-style enum
  one-to-one, so no translation table is needed there).
- `seed` → RoughJS's own `seed` option, so a given element's hand-drawn wobble
  is stable across redraws rather than re-randomizing every frame.
- A fixed `roughness`/`bowing` pair tuned for a clearly "hand-drawn" look
  without becoming illegible (see `roughOptions.ts` for the exact values).

`sceneRenderer.ts` creates one `RoughCanvas` (`rough.canvas(canvas)`) per
frame and passes it down to each shape renderer, which calls
`rc.rectangle`/`rc.ellipse`/`rc.polygon`/`rc.linearPath`/`rc.path` as
appropriate — these draw straight into the same canvas context already
transformed by `withElementTransform`, so rotation and the
scene-to-screen viewport transform apply to RoughJS's output exactly as they
do to every other draw call, with no special-casing needed.

This subsystem previously used a small original jittered-double-stroke
technique instead of RoughJS, specifically to avoid depending on the same
library the reference product uses for this effect. That approach is no
longer in the codebase — see `technical-decisions.md` §6 for why it was
replaced (in short: it looked distinctly worse, especially on filled and
rounded shapes, and RoughJS is an independent, general-purpose open-source
library rather than the reference product's own code or assets).

## 6. Selection overlay

Drawn after all elements, in `sceneRenderer.ts#drawSelectionOverlay`:
single-element selection shows the element's own (possibly rotated) bounding
box with 8 resize handles plus a rotation handle offset above the top edge;
multi-element selection shows a dashed box per selected element plus one solid
box around their merged bounds (resizable as a group — see
`state-management.md` for how group-resize is computed).

## 7. Export rendering

PNG export (`persistence/exportImport.ts#exportToPng`) reuses `renderScene`
itself against a **detached, correctly-sized offscreen canvas** with a
translated viewport (so exported content is tightly cropped to the drawing's
bounds plus a fixed padding) and `selectedIds: []` so no selection chrome is
exported. SVG export does not reuse the canvas renderer (and therefore does
not currently go through RoughJS) — it has its own lightweight
element→SVG-markup serializer (`svgForElement`); exported SVG shapes are
always clean vector primitives regardless of an element's `roughness`. Routing
SVG export through RoughJS's own SVG mode (`rough.svg`) so exports visually
match the sketchy canvas look is listed as follow-up work in `progress.md`.
