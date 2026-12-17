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
| `locked` | `boolean` | reserved for a future "lock element" control (data model supports it; no UI exposes it yet — see `progress.md`) |

## 2. Element types

- **`RectangleElement`** — adds `roundness: number` (corner radius as a fraction
  of `min(width, height) / 2`).
- **`EllipseElement`**, **`DiamondElement`** — no extra fields; geometry is
  derived purely from the bounding box.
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
```

`elementOrder` is a plain array of ids rather than a z-index field on each
element, so reordering (bring forward/backward/front/back) is an array splice,
and paint order is always exactly "iterate `elementOrder`" with no sorting step.

## 5. Persisted shape (IndexedDB)

Database `sketchbin-db`, two object stores:

- **`scenes`** — a single document, `id: "current"`, holding
  `{ elements, elementOrder, viewport, updatedAt }`. Sketchbin is a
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
  createdAt: number
}
```

Flat and human-readable by design; `elementOrder` is reconstructed from array
order on import rather than stored twice. `parseSketchbinJson` validates the
`sketchbin: true` marker before accepting a file, so importing an unrelated JSON
file fails with a clear error instead of corrupting the scene.
