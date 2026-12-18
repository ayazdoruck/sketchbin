# Sketchbin — Technical Decisions

Format per decision: **Chosen** / **Why** / **Alternatives considered** /
**Consequences**.

## 1. Rendering: Canvas 2D, not SVG

**Chosen**: a single `<canvas>`, redrawn imperatively on state change.

**Why**: the drawing engine repaints the *whole* visible scene on most
interactions anyway (drag, resize, pan, zoom all move or resize multiple
things at once), so an immediate-mode renderer is a natural fit; freehand
strokes and the hand-drawn "sketchy" stroke jitter are inherently path/pixel
operations; PNG export is a single `canvas.toBlob()` call with no
serialization step.

**Alternatives considered**: SVG, where every element is a DOM node. This
would have made hit-testing and the selection UI "free" (native DOM
`getBoundingClientRect`/event targets) and made SVG export trivial
(serialize the existing DOM). It loses on freehand-stroke smoothness/perf at
large point counts and couples the document structure to the DOM, which
matters less for this product's expected scene sizes but was still judged
the weaker fit for a sketch-first (not diagram-precision-first) tool.

**Consequences**: hit-testing, resize/rotate handles, and the selection
overlay are hand-written (`engine/geometry/hitTest.ts`, the overlay code in
`sceneRenderer.ts`) instead of inherited from the DOM. SVG export is a
*separate* serializer (`exportImport.ts#svgForElement`), not a reuse of the
canvas renderer, because the two renderers draw genuinely different output
(sketchy canvas jitter vs. clean SVG primitives).

## 2. State: Zustand, two stores

**Chosen**: Zustand, split into `sceneStore` (the drawing) and `uiStore`
(everything about how it's currently being viewed/edited). Full reasoning in
`state-management.md` §1.

**Alternatives considered**: Redux Toolkit (more ceremony for no concrete
benefit here — no time-travel debugging requirement, no large team needing
enforced action/reducer conventions); React Context + `useReducer` (would
require wrapping consumers in `useSyncExternalStore`-style patterns anyway to
avoid re-rendering the whole tree on every pointer move, which Zustand already
solves).

**Consequences**: non-React engine code calls `store.getState()`/`setState()`
directly, keeping `engine/` framework-agnostic (see `architecture.md` §1).

## 3. Styling: CSS Modules + CSS custom-property design tokens, not Tailwind

**Chosen**: hand-authored CSS Modules per component, with a shared
`styles/tokens.css` defining color/spacing/radius/shadow/typography custom
properties (light and dark values swapped via `[data-theme]`).

**Why**: Sketchbin's chrome is a small, fixed set of bespoke floating panels
(toolbar, properties panel, status bars, dialogs) with a deliberately original
visual identity — not a large app assembled from many ad-hoc utility-class
combinations. Centralized tokens plus scoped per-component stylesheets gave
precise control over that identity with no build-time utility-generation step
and no risk of class-name collisions, at the cost of writing CSS by hand
rather than composing utilities.

**Alternatives considered**: Tailwind CSS (the brief's other suggested
option). Rejected for this project specifically because a hand-crafted,
non-generic look benefits more from named, reusable tokens than from utility
classes, and the component count here is small enough that CSS Modules carry
no real maintenance cost.

## 4. Undo/redo: full-snapshot history, not command/patch replay

**Chosen**: see `state-management.md` §2 — `beginHistoryEntry()` captures a
deep-cloned `{ elements, elementOrder }`before a discrete change; undo/redo
swap the whole pair.

**Alternatives considered**: a command pattern recording an inverse operation
per action type (`MoveCommand`, `ResizeCommand`, `DeleteCommand`, ...). This is
more memory-efficient for very large scenes and allows finer-grained
operational-transform-style merging (useful for real-time collaboration,
which Sketchbin does not implement). It requires writing and maintaining a
correct inverse for every mutation, including compound ones like group/ungroup
or a multi-element resize.

**Consequences**: history entries are O(scene size) in memory, capped at 100
entries — acceptable for a single-user, browser-local app at the scale this
product targets. Every new element type or mutation automatically participates
in undo/redo correctly with zero extra code, since nothing needs to also write
an inverse-operation branch.

## 5. Persistence: hand-written IndexedDB wrapper, no `idb`/Dexie dependency

**Chosen**: a ~70-line direct wrapper (`persistence/db.ts`) over the native
`indexedDB` API.

**Why**: Sketchbin's storage needs are two object stores and four operations
(get/put scene, get/put file blob) — small enough that a dependency
(even a 1KB one like `idb`) would be pure overhead for the amount of
boilerplate it would actually remove. Consistent with the brief's "no
unnecessary dependencies" requirement.

## 6. Hand-drawn stroke style: RoughJS, revised from an original jitter technique

**Current choice**: `engine/render/roughOptions.ts` + `shapeRenderers.ts` use
[RoughJS](https://roughjs.com) (`rc.rectangle`/`rc.ellipse`/`rc.polygon`/
`rc.linearPath`/`rc.path`, bound to the live canvas context via
`rough.canvas(canvas)`) to draw every `roughness: 'sketchy'` shape, line, and
arrowhead. `roughness: 'clean'` elements are unaffected and still use plain,
precise Canvas 2D paths (`ctx.rect`/`ctx.ellipse`/custom polygons) with no
RoughJS involvement, so a user who wants crisp geometry still gets exactly
that.

**History of this decision**: the first implementation of this subsystem was
a small original technique — stroking each path twice with seeded-random
per-segment offsets (`createSeededRandom`, a mulberry32 PRNG) — specifically
to avoid depending on the same hand-drawn-rendering library the reference
product uses. In practice that approach under-delivered: corners on filled
shapes (especially the rounded rectangle, approximated as a beveled polygon)
read as stiff and "faceted" rather than hand-drawn, and the jitter was too
subtle to convincingly sell the sketch aesthetic that is this product's core
visual identity. Revisited after direct feedback that shapes — the rounded
rectangle in particular — looked poor.

**Why RoughJS specifically**: it is a general-purpose, MIT-licensed,
third-party open-source rendering library (not the reference product's source
code, branding, or any proprietary asset) built exactly for this problem —
procedurally generating hand-drawn-looking strokes and fills (hachure,
cross-hatch, solid) from arbitrary vector geometry, including real SVG-path
input via `rc.path()`, which is what makes a properly *rounded* hand-drawn
rectangle possible at all. Using it is no different, licensing- or
originality-wise, than depending on any other narrowly-scoped open-source
utility library (compare to how this project already depends on React,
Vite, or Zustand rather than hand-rolling those). It is a deliberate reversal
of the earlier "no dependency" stance specifically for this one subsystem,
made because the in-house version was not good enough and a mature,
purpose-built library closes that gap directly — consistent with "no fake
implementations presented as finished features."

**Consequences**: `roughOptions.ts` maps Sketchbin's own style fields
(`strokeColor`, `strokeWidth`, `strokeStyle`, `backgroundColor`, `fillStyle`,
`seed`) to RoughJS's `Options`, so none of `types/elements.ts`,
`sceneStore`, or any tool/UI code changed — the swap was fully contained to
the rendering layer, which is exactly the payoff of keeping rendering behind
its own module boundary (`architecture.md` §1). `roughness: 'clean' |
'sketchy'` remains a per-element enum (not a continuous "roughness amount")
for the same reason as before — it is the two states users actually choose
between. The production bundle grew by roughly 9KB gzipped as a result —
judged a reasonable cost for the visual-quality gain in a product whose main
selling point *is* its hand-drawn look. SVG export (`persistence/
exportImport.ts`) still uses its own independent, clean-vector serializer
and does not (yet) route through RoughJS's SVG mode — see `progress.md` for
this as a follow-up.

## 7. Arrow-to-shape binding: fixed bounding-box fraction, not edge-sliding

**Chosen**: see `data-model.md` §3 — a bound endpoint is anchored at a fixed
`(fx, fy)` fraction of the shape's bounding box, recomputed on every move/
resize of that shape.

**Alternatives considered**: the reference product's approach, where the
attach point slides along the shape's silhouette based on the angle toward the
arrow's other endpoint (so the arrow always looks like it exits from the
"nearest" edge even as the shapes are rearranged).

**Why not**: materially more geometry work (continuous closest-point-on-
silhouette computation, redone on every frame of every connected shape's
move) for a secondary/advanced-tier feature (per the research's own feature
tiering). The fixed-fraction approach still correctly keeps arrows attached
through moves and resizes — the core value — and is honestly documented as a
simplification rather than silently passed off as feature-complete.

**Consequences**: rotating a bound shape does not re-anchor its arrows (a
documented limitation — see `progress.md`); binding detection also ignores
rotation when deciding whether an endpoint landed on a shape.

## 8. Theme toggle does not recolor existing elements

**Chosen**: switching light/dark only changes the *default* stroke color
offered for newly created elements (`uiStore`'s `INK_FOR_THEME` swap); already-
drawn elements keep their literal stored `strokeColor`.

**Alternatives considered**: the reference product's behavior, confirmed by
research (`research/visual-design-system.md` §1) to re-render near-black/near-
white strokes inverted at draw time while leaving the stored value untouched.

**Why not**: that approach is a specific heuristic (invert colors near the
grayscale extremes) that silently changes what's *drawn* without changing
what's *stored*, which can surprise users inspecting exported files or JSON.
Sketchbin's simpler rule — stored data is always literally what you see,
only fresh defaults adapt — was judged more predictable and easier to
reason about, as an independent product decision.

## 9. One continuous autosaved scene, not a multi-file manager

**Chosen**: a single working drawing, autosaved continuously to IndexedDB
(`scenes` store, one document keyed `"current"`), with explicit "Save as
Sketchbin file" / "Open Sketchbin file" for named `.json` files on disk.

**Why**: matches the reference product's own default, verified experience
(research: `workflows.md`, `technical-observations.md`) of "the canvas you
left is the canvas you get back," which is the behavior most directly required
by the brief's Phase 6 ("automatic local saving," "reopening previous
drawings"). A full multi-document project/file browser was judged out of
scope for this iteration (see `progress.md`/`implementation-plan.md`).

## 10. IDs and small utilities: platform APIs over micro-dependencies

**Chosen**: `crypto.randomUUID()` for element/binding ids (no `nanoid`/`uuid`
package); hand-written inline SVG icons in `components/icons.tsx` (no icon
library). Both are one-line-or-equivalent needs already covered natively by
evergreen browsers, so adding a package for either would be pure dependency
weight with no functional gain — directly in service of the brief's "no
unnecessary dependencies" requirement. The icon set is also, independently,
required to be original rather than reused from the reference product's own
iconography.

## 11. "Double arrow" via general start/end arrowhead controls, not a dedicated tool

**Chosen**: the properties panel exposes both "Arrowhead start" and
"Arrowhead end" controls (`PropertiesPanel.tsx`) for any line/arrow, backed by
`startArrowhead`/`endArrowhead` defaults now stored on `uiStore.style` (used
by `createLinear` whenever a new Arrow is drawn). Setting both ends to "Arrow"
produces a double-headed arrow.

**Alternatives considered**: a separate "Double Arrow" toolbar button/tool, as
listed in the brief's shape toolkit (§5.1). Rejected because the toolbar
already carries 14 tools and had just needed a horizontal-scroll fix for
narrow viewports (Priority 1) — adding single-purpose variant tools for what
is really just "both ends of the existing Arrow tool set the same way" makes
the toolbar worse for a capability the properties panel already covers more
generally (any arrowhead combination, not just double-plain-arrows).

**A bug this surfaced and fixed**: the pre-existing "Arrowhead end" control
was visible and clickable while the Arrow tool was active with nothing yet
selected, but silently did nothing in that state (`applyElementPatch`
early-returned without a selection) — a dead control, violating the project's
own "every visible control must perform its advertised action" rule. Fixed by
routing both arrowhead controls through the same `applyStyle` path every other
style control already uses, which updates `uiStore.style` (so it now
correctly affects the *next* arrow drawn) and the current selection when one
exists.

## 12. New shapes (Triangle, Star) share rendering/hit-testing geometry

**Chosen**: `engine/geometry/polygonShapes.ts` computes each shape's vertex
list once (`trianglePoints`, `starPoints`), consumed by both the renderer
(`shapeRenderers.ts#drawPolygonShape`, also now shared with Diamond) and
hit-testing (`hitTest.ts`, via a generic `pointInPolygon` ray-cast added to
`geometry/vector.ts`). Diamond was refactored onto the same shared
`drawPolygonShape` helper rather than leaving three near-identical
clean/sketchy branch pairs.

**Why this matters for the star specifically**: a star is concave, so the
cheap "is the point within the bounding box" tests used by Rectangle/Ellipse/
Diamond would be visibly wrong — clicking in the empty notch between two
points would incorrectly select the shape. Using the same real vertex list for
hit-testing as for rendering guarantees they can never disagree, and is
covered by a regression test (`geometry/__tests__/polygonShapes.test.ts`)
asserting the notch point is correctly *outside* the shape.

**Star point count / inner-radius ratio are fixed constants**, not a
per-element property with properties-panel controls — a deliberate scope
decision (one well-executed shape over a configurable-but-half-finished one),
consistent with how `roughness` stayed a two-state enum rather than a
continuous slider.

## 13. A genuine PNG-export transparency bug, found while adding canvas background customization

While wiring up the new "Canvas background" setting, inspection of the
existing `exportToPng` revealed it never actually produced a transparent PNG:
`renderScene` always filled the canvas with an opaque theme color first, and
the export function's separate "composite a background color on top unless
`'transparent'`" step could only ever add a backdrop *under* already-opaque
pixels — which does nothing visible. Exported "transparent" PNGs had silently
always been opaque light-paper-colored images.

**Fix**: `RenderOptions.canvasBackgroundColor` now accepts `null` to mean
*genuinely* paint nothing (`ctx.clearRect` instead of `ctx.fillRect`), and
`exportToPng` passes `null` exactly when the caller asked for `'transparent'`,
removing the old two-canvas compositing dance entirely (a literal requested
color is now painted directly in the single `renderScene` pass). Verified by
decoding an exported PNG and reading back an actual pixel's alpha channel
(`0`, confirmed in a live browser check) rather than just checking the export
didn't throw.

**Consequence for the new feature**: a drawing's own `canvasBackgroundColor`
happens to share the exact same shape ('transparent' | literal color) as
`exportToPng`'s `backgroundColor` parameter, so `StatusBar.tsx` passes it
straight through with no translation — a drawing with no customized
background still exports transparent (useful for pasting elsewhere); one with
a customized background exports with that literal color.

## 14. Polygon: sides as a user-adjustable property, unlike Star's fixed count

**Chosen**: the new `polygon` element type stores `sides: number` (3-12,
default 6) directly on the element and exposes it as a "Sides" slider in the
properties panel — unlike Star, whose point count is a fixed constant (§12).
Geometry reuses the same shared pattern: `polygonShapes.ts#polygonPoints(box,
sides)` is consumed identically by the renderer
(`shapeRenderers.ts#drawPolygon`) and hit-testing (`hitTest.ts`), so they
cannot disagree, same reasoning as Triangle/Star/Diamond.

**Why different from Star here**: a star's silhouette *is* its 5-point
identity — making the point count configurable would mostly produce shapes
that no longer read as "a star." A regular polygon has no such fixed
identity; "hexagon vs. octagon vs. decagon" are all equally valid, common
requests (flowchart nodes, icons), so fixing the side count the way Star's
point count is fixed would be an arbitrary, unhelpful restriction rather than
a scope simplification.

**Side count lives outside `StyleDefaults`**: `uiStore.polygonSides` is a
sibling field next to `style`, not a member of it, because it's geometry
(like `roundness`) rather than a visual style (color, fill, stroke). It still
follows the same "carries forward across tool uses" behavior as every actual
style default — the properties-panel slider updates it for whichever polygon
is selected (if any) and also for the *next* polygon the tool creates,
mirroring `applyStyle`'s dual effect exactly.

## 15. Backend: Supabase, chosen and provisioned by the user

**Chosen**: Supabase (hosted Postgres + Auth + Storage), not built or
selected by this session — the user provisioned the project, schema, RLS
policies, and storage bucket themselves and supplied real credentials. This
session's role was to verify that schema directly against the live project
(`list_tables`, `pg_policies`, `storage.buckets` — see `database-schema.md`)
before writing any client code against it, rather than trust the
description alone, and to explain the proposed *client-side* architecture
back in Turkish before implementing (opt-in auth, cloud sync layered on the
existing local autosave, version-based conflict handling) per the mission's
rule on explaining significant structural changes.

**Why this still mattered to verify rather than just build against the
description**: the schema the user described (profiles, drawings with a
version column, a private storage bucket) matched what was actually
provisioned exactly, but confirming that first — rather than assuming it —
is what made it possible to write `database-schema.md` as ground truth
instead of a restatement of someone's claim, and caught the RLS policies'
exact `storage.foldername(name)[1] = auth.uid()` path convention before any
upload code could get it wrong.

**Full reasoning for the client-side sync design** (one drawing per account
for now despite the schema supporting many, version-based conflict
detection instead of timestamp comparison, and two real StrictMode-related
bugs found via live testing) lives in `cloud-sync.md` and
`authentication.md` rather than duplicated here — both are referenced from
`progress.md`'s Priority 3 entry.

## 16. Alignment guides: move-only, always on, no grid interaction

**Chosen**: smart guides (`engine/geometry/snapping.ts`) snap a dragged
selection to other elements' edges/centers, always active with no setting
to disable — consistent with every reference implementation (Figma,
Sketch, Illustrator) treating this as low-friction-by-default rather than
an opt-in preference, since it only ever engages while actively dragging
and only within a small pixel threshold.

**Scoped to move, not resize**: resizing already has its own modifier
interactions (Shift for aspect lock, Alt for resize-from-center); snapping
a box's size *and* position correctly during a resize while respecting
those is a meaningfully different, harder problem than snapping a pure
translation, and attempting both in one pass risked a shallow, half-correct
resize-snap shipping alongside a solid move-snap. Move-snapping alone is
still the higher-value half — resizing to align is a less common gesture
than dragging to align. Full reasoning and what was tested in
`progress.md`'s Priority 4 (alignment/snap guides) entry.

**No snap-to-grid interaction**: the existing grid is purely visual (a
drawn backdrop, see `rendering-engine.md`), and this pass didn't add
snapping to its lines or decide how element-snap and grid-snap should
interact if both existed — a reasonable small follow-up, not attempted here
to keep this pass's scope to what was actually tested end to end.

## 17. Frame membership: explicit `frameId`, assigned once, not continuous

**Chosen**: an explicit `frameId: string | null` field on every element
(not just shapes — on `BaseElement`, so even a frame could technically hold
another frame's id, though nothing uses that), assigned once when a frame
is drawn around existing elements, rather than two tempting alternatives:

- **Computed-by-position membership** (no stored field at all — an element
  "belongs" to whichever frame currently contains its bounds, recomputed on
  every query) avoids a schema field, but makes "move the frame, drag its
  members along" expensive and fragile: you'd need to recompute membership
  *before* a move starts (based on positions that are about to change) and
  there's no stable notion of membership to show in a properties panel or
  rely on elsewhere. Early Excalidraw actually worked this way before
  moving to explicit ids for exactly these reasons.
- **Continuous re-evaluation** (checking containment after every drag, for
  every element, not just at frame-creation time) is the more "magical,"
  more expected feel long-term, but is a meaningfully larger problem: it
  needs to handle a frame and a non-member both being dragged at once,
  partial-overlap ambiguity, and interacts with groups and multi-select in
  ways that need their own design pass. Attempting it alongside the rest of
  Frame's core risked shipping a half-working version of the fanciest part
  while shortchanging the solid, well-tested core. Deliberately deferred —
  see `progress.md`'s Frame entry §4 for the full list of what that means
  is and isn't possible right now (dragging a member out of a frame later
  doesn't release it, for instance).

**Frames always render and hit-test behind everything else**, independent
of `elementOrder` — they're a container, not drawing content, and a member
rendered "under" its own frame would look broken. This needed `sceneRenderer
.ts` to do two passes (frames first, then everything else) and `ToolController
#topHitAt` to check non-frame elements before ever falling back to a frame,
rather than just adding a `case 'frame'` to the existing single top-to-
bottom `elementOrder` loop both already had — the single-loop version would
have made a member unclickable whenever its wrapping frame happened to sit
later in `elementOrder` than the member itself (the common case, since a
frame is usually drawn *around* elements that already existed).

## 18. "Current drawing" is a per-device pointer, not an account-wide concept

**Chosen**: when the multi-drawing dashboard and cloud image storage were
added, `cloudSync.ts` kept tracking exactly one drawing id at a time (now
settable via `setCurrentDrawing`, called by the dashboard) rather than
introducing some account-level "active drawing" the server is aware of.
Switching drawings is purely a local `localStorage` cache update plus a
scene swap — the server only ever sees ordinary reads and writes to
whichever row id the client happens to send.

**Why**: an account-wide "active drawing" would need to live somewhere
server-side (a new column, or a separate small table) and immediately
raises a question this pass has no reason to answer yet — what happens
when the *same account* has the dashboard open in two tabs and switches
drawings in one? Keeping "current" purely local sidesteps that entirely:
each tab/device independently decides what it's looking at, exactly like a
single autosaved document already worked before multi-drawing existed, just
now with a choice of *which* document. If multi-tab-aware "what is everyone
looking at" ever becomes a real requirement, that's Priority 5
(collaboration) territory, not a Priority 3 concern.

**The dashboard reuses `ensureImagesAvailableLocally`/`uploadImagesForPush`
from `imageStorage.ts` rather than duplicating image-sync logic** —
opening a drawing from the dashboard needs exactly the same "make sure
every image this drawing references is available locally before the scene
swap" step reconcile-on-sign-in already needed, so it calls the identical
function rather than re-implementing a second copy of the same fetch-and-
cache logic. See `cloud-sync.md` §7–8 for the full design and what was
tested.
