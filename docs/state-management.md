# Sketchbin — State Management

## 1. Why Zustand, and why two stores

Zustand was chosen (per the brief's own suggestion) over Redux/Context for three
concrete reasons relevant to a canvas app: (1) components can subscribe to a
narrow selector (`useSceneStore(s => s.selectedIds)`) and only re-render when
*that slice* changes, which matters when pointer-move events can fire dozens of
times a second; (2) `store.getState()` gives non-React code (the entire
`engine/` layer) synchronous read/write access without needing hooks or a
Provider tree; (3) it has effectively zero boilerplate compared to Redux's
actions/reducers/dispatch ceremony for what is, in the end, a fairly direct
"mutate this map of elements" state shape.

State is split into two stores by **volatility and audience**, not by feature:

- **`sceneStore`** — the drawing itself: `elements`, `elementOrder`,
  `selectedIds`, `editingTextId`, plus undo/redo. This is the data that gets
  autosaved and exported.
- **`uiStore`** — everything about *how the user is currently looking at and
  interacting with* the drawing: `activeTool`, `toolLocked`, style defaults for
  new elements, `viewport`, `theme`, grid toggle, context menu position, open
  dialog, status toast. None of this is part of the drawing's saved content
  (except `viewport`, which is persisted purely as a "where was I" convenience,
  not as drawing data).

Keeping these separate means, for example, that panning the canvas (a `uiStore`
write) never touches `sceneStore` and so never invalidates `sceneStore`-only
selectors, and that `historyManager`'s undo/redo snapshots only ever need to
contain `{ elements, elementOrder }` — not viewport or tool state, which
shouldn't be undone when the user presses Ctrl+Z.

## 2. `sceneStore` in detail

All mutating actions (`addElement`, `updateElement`, `updateElements`,
`removeElements`, selection setters, z-order reordering, group/ungroup) are
plain synchronous Zustand `set()` calls — no middleware, no async. Every
element-mutating action bumps that element's `version` field, which exists so
future code (or a future React.memo'd per-element component, if the renderer
ever needs one) can cheaply tell "did this specific element change" without a
deep-equality check.

### History

`beginHistoryEntry()` / `cancelHistoryEntry()` / `undo()` / `redo()` wrap a
generic `HistoryManager<T>` (`engine/history/historyManager.ts`) instantiated
once, outside React, holding `structuredClone`d `{ elements, elementOrder }`
snapshots. The model is **explicit snapshot-before-mutation**, not automatic
action-log replay:

- Callers (mostly `ToolController`) call `beginHistoryEntry()` exactly once,
  immediately before a discrete user-visible change begins (a drag start, a
  style-panel click, a delete, a paste) — not on every intermediate
  `pointermove`, so a single drag is a single undo step regardless of how many
  frames it spans.
- If the gesture turns out to be a no-op (e.g., a plain click with no drag),
  the caller calls `cancelHistoryEntry()` to pop the speculative snapshot back
  off instead of leaving a do-nothing undo step in the stack.
- `undo()`/`redo()` swap the *entire* `{ elements, elementOrder }` pair rather
  than replaying an inverse operation. This trades a small amount of memory
  (bounded — the stack caps at 100 entries) for correctness simplicity: there
  is no separate "how do I invert a resize/rotate/group/ungroup" code path to
  keep in sync with the forward operation, because undo is just "restore the
  prior full state."

This was a deliberate choice over a command/patch-based history (see
`technical-decisions.md` §4).

## 3. `uiStore` in detail

Holds `ToolType`, `StyleDefaults` (the stroke/fill/width/etc. that new elements
will be created with), `Viewport`, `ThemeMode`, and assorted UI toggles. Two
details worth calling out:

- **Theme-aware default ink color.** The canvas background itself switches
  with the theme (see `rendering-engine.md`), so a fixed default stroke color
  would become invisible against one of the two backgrounds. `INK_FOR_THEME`
  maps each theme to a legible default, and `toggleTheme`/`setTheme` swap the
  *current default* between the two inks **only if it was still exactly at the
  other theme's default** — i.e., a user's deliberate custom color choice is
  never silently overwritten by a theme toggle, only the "untouched default"
  case is kept legible. Existing elements already drawn on the canvas are never
  recolored by a theme switch (see `technical-decisions.md` §8 for why this
  was chosen over Excalidraw's render-time color-inversion approach).
- **`canvasSize.ts`** is deliberately *not* part of either Zustand store: it is
  a plain module-level `{ width, height }` updated by `CanvasStage`'s
  `ResizeObserver` and read on-demand by zoom/fit-to-screen actions. It changes
  on every window resize, which would be wasteful to push through a reactive
  store when nothing needs to *re-render* in response to it — it only needs to
  be read at the moment a zoom action runs.

## 4. Data flow for non-React code

`engine/tools/toolController.ts` and `engine/viewportActions.ts` import
`useSceneStore`/`useUiStore` directly and call `.getState()`/`.setState()` —
they are plain TypeScript classes/functions, not hooks, and are instantiated
once per `CanvasStage` mount (`ToolController`) or called as free functions
(`viewportActions`). This is what makes the engine layer framework-agnostic:
it would work identically if the React shell were swapped for something else,
since nothing in `engine/` imports `react`.
