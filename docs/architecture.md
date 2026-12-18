# Sketchbin — Architecture

## 1. Overview

Sketchbin is a client-only, single-page web application with an *optional*
backend. Every drawing lives in the browser first (in-memory while editing,
persisted to IndexedDB for autosave) and every core feature — drawing,
selection, history, export — runs entirely on the client with zero
configuration. A Supabase backend (Postgres + Auth + Storage, provisioned by
the user — see `database-schema.md`) adds opt-in accounts and cross-device
cloud sync on top of that, layered on rather than replacing the local-first
model: the app is fully functional with no `.env` file at all, and signing
in is reached only through an explicit menu action, never a gate. See
`authentication.md` and `cloud-sync.md` for that layer.

The codebase is organized into five layers, each with a single responsibility and a
one-way dependency direction (a layer may depend on layers to its left, never to
its right):

```
types  →  engine  →  state  →  persistence  →  components (React)
```

- **types** (`src/types/elements.ts`) — the drawing data model. Pure TypeScript
  types, zero logic, zero framework dependency.
- **engine** (`src/engine/**`) — the drawing engine: geometry, hit-testing,
  element creation/mutation, canvas rendering, tool/gesture handling, undo/redo,
  arrow-shape binding. Framework-agnostic — nothing in `engine/` imports React.
- **state** (`src/state/**`) — two small Zustand stores that hold the
  application's live state and expose it (and the engine operations that mutate
  it) to the UI.
- **persistence** (`src/persistence/**`) — IndexedDB autosave/restore, PNG/SVG/JSON
  export and import, image file storage.
- **components** (`src/components/**`, `src/App.tsx`) — React presentation layer:
  toolbar, properties panel, canvas host, dialogs, context menu. Components call
  into `engine`/`state`/`persistence`; they do not contain drawing logic
  themselves.

This separation exists because the brief explicitly calls for the drawing engine
to be "a dedicated subsystem rather than a collection of unrelated UI
components." Concretely, this means: every one of `engine/geometry`,
`engine/elements`, `engine/render`, `engine/tools`, and `engine/history` is unit
and manually testable without ever mounting a React component, and in fact the
project's automated test suite (see `testing-strategy.md`) does exactly that —
it imports engine modules directly and never touches React or the DOM.

## 2. Module map

```
src/
  types/elements.ts          Element data model (Rectangle, Ellipse, Diamond,
                              Linear (line/arrow), Draw (freehand), Text, Image)

  engine/
    geometry/
      vector.ts              Point math, seeded PRNG for sketchy rendering
      bounds.ts               Bounding boxes, rotation-aware bounds, relative-point
                              normalization for line/draw elements
      hitTest.ts              Point-in-element tests, resize/rotate handle geometry
      viewport.ts             scene <-> screen coordinate conversion, zoom helpers
    elements/
      factory.ts              createRectangle/createEllipse/.../duplicateElement
      resize.ts                Resize-box math (corner/edge handles, aspect lock,
                                resize-from-center)
      text.ts                 Canvas-based text measurement (auto-sizing text boxes)
      bindings.ts             Arrow/line <-> shape binding (attach, follow-on-move)
    render/
      sceneRenderer.ts        Canvas draw loop orchestrator + selection overlay + grid
      shapeRenderers.ts       Per-element-type drawing (rectangle/ellipse/diamond/
                              linear/freehand/text/image)
      sketchy.ts              Clean-mode shape path + hachure/cross-hatch fill helpers
      roughOptions.ts         Maps element style -> RoughJS options (the sketchy style)
    tools/
      toolController.ts       Pointer-gesture state machine for every tool (select,
                              move, resize, rotate, marquee, draw-shape, draw-line,
                              draw-freehand, erase, pan)
    history/
      historyManager.ts       Generic snapshot undo/redo stack
    viewportActions.ts        Zoom in/out/reset/fit-to-screen (shared by the zoom
                              control UI and keyboard shortcuts)

  state/
    sceneStore.ts             Zustand store: elements, z-order, selection, history
    uiStore.ts                Zustand store: active tool, style defaults, viewport,
                              theme, dialogs, context menu, status toast
    canvasSize.ts             Tiny non-reactive registry of the canvas's current
                              pixel size (read by zoom/fit actions)

  persistence/
    db.ts                     Raw IndexedDB wrapper (two object stores: scenes, files)
    autosave.ts               Debounced autosave + restore-on-launch
    exportImport.ts           PNG / SVG / JSON export, JSON import, scene bounds
    imageImport.ts            Image file picking + blob storage for the Image tool

  components/
    Layout/AppShell.tsx       Top-level layout: mounts every floating panel
    Canvas/CanvasStage.tsx    The <canvas> element; owns pointer/wheel/keyboard
                              wiring and the render-on-change effect
    Canvas/TextEditorOverlay.tsx  The DOM <textarea> overlaid during text editing
    Toolbar/                 Tool selection
    PropertiesPanel/         Style editing (stroke/background/fill/width/etc.)
    StatusBar/                Undo/redo + app menu (StatusBar.tsx) and zoom
                              controls (ZoomControl.tsx)
    ContextMenu/              Right-click menu
    Dialogs/                  Keyboard-shortcuts and clear-canvas dialogs
    icons.tsx                 Hand-written inline SVG icon set (no icon library)

  hooks/useKeyboardShortcuts.ts   Global keyboard shortcut handling

  debug/devTools.ts               Dev-only (import.meta.env.DEV-gated) hook
                                  exposing the live stores on window for QA;
                                  dead code in production builds

  styles/tokens.css, global.css   Design tokens (CSS custom properties) + reset
```

## 3. Request/data flow for a typical interaction

Example: the user drags out a rectangle.

1. `CanvasStage` converts the pointer's screen coordinates to scene coordinates
   (`engine/geometry/viewport.ts`) and forwards a plain `{ scenePoint, shiftKey,
   altKey }` struct to `ToolController.pointerDown`.
2. `ToolController` (no React, no DOM) asks `sceneStore` to begin a history
   entry, creates a `RectangleElement` via `engine/elements/factory.ts`, and adds
   it to `sceneStore`.
3. Each `pointermove` updates the same element's `width`/`height` directly in
   `sceneStore` via `updateElement`.
4. `CanvasStage` subscribes to the pieces of `sceneStore`/`uiStore` it cares
   about; any change re-runs a `useEffect` that calls
   `engine/render/sceneRenderer.ts#renderScene` to redraw the `<canvas>`
   imperatively. React's reconciler never touches canvas pixels — the only
   React re-render work per pointer move is the cheap hook subscription
   check, which keeps dragging smooth even though every intermediate frame
   goes through Zustand.
5. On `pointerup`, `ToolController` finalizes the shape (or discards the history
   entry if nothing actually changed) and, unless the "keep tool active" lock is
   on, switches `uiStore.activeTool` back to `selection`.
6. Independently, `persistence/autosave.ts` has subscribed to both stores; 500ms
   after the last change it persists the scene to IndexedDB.

## 4. Why Canvas, not SVG

Both were evaluated (see `technical-decisions.md` for the full comparison).
Canvas 2D was chosen because: the scene is redrawn imperatively on every change
rather than diffed, which avoids any SVG-DOM-size concerns as a drawing grows;
freehand strokes and the hand-drawn "sketchy" stroke style are naturally
pixel/path-based operations; and PNG export is a direct canvas-to-blob call with
no serialization step. The trade-off is that hit-testing and the selection
UI must be written by hand (`engine/geometry/hitTest.ts`,
`engine/render/sceneRenderer.ts`'s overlay) instead of being "free" from DOM
event targets, which is exactly the dedicated-engine work this architecture
isolates into `engine/`.

## 5. Extensibility

Adding a tenth element type means: add it to the `SketchElement` union in
`types/elements.ts`, add a `createX` factory, add a renderer function in
`shapeRenderers.ts`, add a hit-test branch in `hitTest.ts`, and add a toolbar
entry. No other layer needs to change — `sceneStore`, `historyManager`,
`autosave.ts`, and the export pipeline are all written generically against
`SketchElement`/`ElementMap` and need no per-type special-casing beyond that.
