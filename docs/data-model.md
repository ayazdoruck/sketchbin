# Sketchbin — Data Model

Source of truth: `src/types/elements.ts`.

## 1. Element base shape

Every element on the canvas shares `BaseElement`:

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | `crypto.randomUUID()` |
| `type` | `ElementType` | discriminant for the `SketchElement` union |
| `x`, `y` | `number` | top-left of the **unrotated** bounding box, in scene units |
| `width`, `height` | `number` | unrotated bounding box size |
| `angle` | `number` | radians; rotation is applied around the box center at render/hit-test time, never baked into `x/y/width/height` |
| `strokeColor`, `backgroundColor` | `string` | hex color or the literal string `"transparent"` |
| `fillStyle` | `'hachure' \| 'cross-hatch' \| 'solid'` | |
| `strokeWidth` | `number` | px at zoom 1 |
| `strokeStyle` | `'solid' \| 'dashed' \| 'dotted'` | |
| `roughness` | `'clean' \| 'sketchy'` | see `rendering-engine.md` |
| `opacity` | `number` | 0–100 |
| `seed` | `number` | deterministic seed (passed straight to RoughJS) so an element's hand-drawn wobble is stable across re-renders |
| `groupIds` | `string[]` | innermost group last; empty = ungrouped |
| `version` | `number` | bumped on every mutation; a cheap "did this element change" signal |
| `locked` | `boolean` | toggled from the properties panel or the right-click menu; a locked element is skipped by ordinary click/marquee/select-all hit-testing (`engine/geometry/hitTest.ts`) but can still be targeted by right-click (`includeLocked`) so it can be unlocked again — see `progress.md`'s Priority 4 entry |
| `frameId` | `string \| null` | the `FrameElement` (see below) this element is a member of, or `null`. Assigned only once, at the moment a frame is drawn around it — there's no continuous re-evaluation as elements are later dragged in or out of an existing frame, see `technical-decisions.md` |

## 2. Element types

- **`RectangleElement`** — adds `roundness: number` (corner radius as a fraction
  of `min(width, height) / 2`).
- **`EllipseElement`**, **`DiamondElement`**, **`TriangleElement`**,
  **`StarElement`** — no extra fields; geometry is derived purely from the
  bounding box via `engine/geometry/polygonShapes.ts` (shared by rendering and
  hit-testing, so both always agree on where the shape actually is). The star
  is a fixed classic 5-point shape — point count and inner-radius ratio are
  constants, not per-element properties, a deliberate scope decision (see
  `technical-decisions.md`).
- **`FrameElement`** — a visual grouping container, adds `name: string`.
  Renders as a plain crisp outline (never the hand-drawn RoughJS pass other
  shapes get) with its name above the top-left corner, always behind every
  other element regardless of `elementOrder` position. Its own
  `backgroundColor` is always `'transparent'` and it's deliberately excluded
  from `isShape`, so it never shows the background/fill-style controls other
  shapes get in the properties panel. See `technical-decisions.md` for the
  membership model and what's explicitly out of scope (dynamic re-parenting,
  nested frames, clipping).
- **`LinearElement`** (`type: 'line' | 'arrow'`) — adds `points: Point[]`
  (relative to `x, y`), `startArrowhead`/`endArrowhead`
  (`'none' | 'arrow' | 'triangle' | 'dot'`), and `startBinding`/`endBinding:
  PointBinding | null`.
- **`DrawElement`** (freehand) — `points: Point[]`, sampled every ~2 scene
  pixels of pointer movement while drawing.
- **`TextElement`** — `text`, `fontSize`, `fontFamily`, `textAlign`,
  `verticalAlign`, `lineHeight`, and `containerId: string | null` (set when the
  text is a label bound to a shape, created via double-click on that shape).
- **`ImageElement`** — `fileId` (a key into the `files` IndexedDB store, not the
  image bytes themselves), plus `naturalWidth`/`naturalHeight` for aspect-ratio
  bookkeeping.

**Sticky notes are not a distinct element type.** The Sticky Note tool creates
an ordinary `RectangleElement` with a fixed preset (`factory.ts#createStickyNote`:
solid fill, no stroke, `roughness: 'clean'`) — it only differs from the
Rectangle tool in what it's created with, not in data shape, so it needs no
special-casing anywhere else in the app (rendering, export, hit-testing,
properties panel all already handle it as a rectangle).

All element-specific fields are modeled as **discriminated union members**
(`SketchElement = RectangleElement | EllipseElement | ... `), so a
`switch (el.type)` in rendering/hit-testing code gets full type narrowing with
no casts.

## 3. Arrow/line ↔ shape binding

```ts
interface PointBinding {
  elementId: string      // the shape this endpoint is attached to
  focus: Point            // 0..1 fraction of the shape's own bounding box
  gap: number              // reserved for a future visual gap; not yet rendered
}
```

A binding is created once, when a line/arrow is finished near a shape
(`engine/elements/bindings.ts#createBindingForPoint`), by recording *where on the
shape's bounding box* (as a 0..1 fraction, clamped) the endpoint landed — not the
raw scene coordinate. Whenever a bound shape moves or resizes,
`computeBoundArrowUpdates` recomputes the endpoint's absolute position from that
fraction and the shape's *current* geometry, and patches the arrow's `points`.
This is a deliberate simplification over Excalidraw's own edge-sliding binding
(see `technical-decisions.md` §7): the attach point is a fixed fraction of the
shape, not re-projected toward the other endpoint's angle, and binding is not
rotation-aware. It covers the common "connect two boxes with an arrow, then
rearrange the boxes" workflow correctly and predictably.

## 4. Scene (in-memory shape)

```ts
elements: Record<string, SketchElement>   // id -> element
elementOrder: string[]                    // bottom-to-top paint/z-order
selectedIds: string[]
editingTextId: string | null
canvasBackgroundColor: string              // 'transparent' = follow the theme; otherwise a literal CSS color
```

`elementOrder` is a plain array of ids rather than a z-index field on each
element, so reordering (bring forward/backward/front/back) is an array splice,
and paint order is always exactly "iterate `elementOrder`" with no sorting step.

`canvasBackgroundColor` is document-level metadata (like Excalidraw's own
canvas background setting) — saved/exported with the drawing, but deliberately
*not* part of undo/redo history, the same way viewport pan/zoom isn't: it's a
document setting, not an edit a user would expect `Ctrl+Z` to reach.

## 5. Persisted shape (IndexedDB)

Database `sketchbin-db`, two object stores:

- **`scenes`** — a single document, `id: "current"`, holding
  `{ elements, elementOrder, viewport, canvasBackgroundColor, updatedAt }`
  (`canvasBackgroundColor` is optional on read, for scenes saved before the
  field existed — treated as `'transparent'` when absent). Sketchbin is a
  single-continuous-canvas app (like the reference product's default mode), not
  a multi-document file manager — there is one autosaved working scene, plus
  explicit JSON export/import for saving named files to disk.
- **`files`** — `{ id, blob, mimeType, createdAt }`, one row per inserted image.
  Images are content-addressed by a generated id referenced from
  `ImageElement.fileId`, not duplicated into the scene document, so autosaving
  the scene never re-writes image bytes.

## 6. Exported `.sketchbin.json` file shape

```ts
{
  sketchbin: true,
  version: 1,
  elements: SketchElement[],   // elementOrder is implicit in array order
  canvasBackgroundColor?: string,   // optional, defaults to 'transparent' on import
  createdAt: number
}
```

Flat and human-readable by design; `elementOrder` is reconstructed from array
order on import rather than stored twice. `parseSketchbinJson` validates the
`sketchbin: true` marker before accepting a file, so importing an unrelated JSON
file fails with a clear error instead of corrupting the scene.
