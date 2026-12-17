# Sketchbin — Progress Log

Status labels used below: **Not started**, **In progress**, **Completed**,
**Blocked**.

---

## Entry 1 — Environment setup & research

**Status**: Completed

- **Investigated**: `~/Projects` (did not yet contain `sketchbin`); confirmed a
  clean slate for the project.
- **Implemented**: created `~/Projects/sketchbin`; scaffolded with
  `npm create vite@latest . -- --template react-ts`; ran the Reverse Engineer
  Anything (REA) black-box research pass against `https://excalidraw.com`.
- **Files created**: `research/application-overview.md`,
  `research/interface-analysis.md`, `research/drawing-engine-analysis.md`,
  `research/interaction-analysis.md`, `research/workflows.md`,
  `research/visual-design-system.md`, `research/feature-inventory.md`,
  `research/technical-observations.md`, `research/limitations-and-
  assumptions.md`.
- **Tested**: n/a (research phase).
- **Remaining**: none for this entry; research was deliberately scoped as
  black-box UX study, not a line-by-line spec.
- **Problems encountered**: REA's `capture_browser_scenario` action vocabulary
  turned out not to support raw drag gestures, which a canvas-drawing app
  depends on for nearly everything. Worked around by driving a local Chromium
  directly over the Chrome DevTools Protocol for drag/click/keyboard
  interactions, while still using REA's own DOM/network/storage inspection
  tools for the technical-observation findings. Fully disclosed in
  `research/limitations-and-assumptions.md`.
- **Next action**: proceed to architecture/implementation.

## Entry 2 — Foundation (Phase 1)

**Status**: Completed

- **Implemented**: strict TypeScript config, design tokens
  (`styles/tokens.css`), global reset (`styles/global.css`), the data model
  (`types/elements.ts`), the floating-panel `AppShell` layout, `Toolbar`,
  original hand-drawn SVG icon set (`components/icons.tsx`), the two Zustand
  stores (`state/sceneStore.ts`, `state/uiStore.ts`), custom favicon and
  `index.html` metadata.
- **Files**: see `architecture.md` §2 for the full module map.
- **Tested**: `tsc -b` clean; dev server boots with no console errors.
- **Remaining**: none.
- **Next action**: drawing engine.

## Entry 3 — Drawing engine, navigation, editing, styling (Phases 2–5)

**Status**: Completed

- **Implemented**: geometry (`engine/geometry/*`), element factory/resize/
  text-measurement/binding modules (`engine/elements/*`), the canvas renderer
  and original sketchy-stroke technique (`engine/render/*`), the full
  pointer-gesture tool state machine (`engine/tools/toolController.ts`),
  snapshot-based undo/redo (`engine/history/historyManager.ts`), zoom/pan
  actions, the properties panel, context menu, keyboard shortcuts hook, and
  the text-editing DOM overlay.
- **Tested**: extensively, via real dispatched pointer/keyboard/wheel events
  against the live dev server plus store-state assertions (not just visual
  screenshots) — see `testing-strategy.md` §2 for the full checklist. 28
  automated unit tests also cover the geometry/resize/history/binding math
  directly (`npm test`).
- **Problems encountered and fixed during this pass**:
  1. New elements' default stroke color was a fixed dark ink, which became
     invisible once the canvas background switched to dark theme. Fixed with
     a theme-aware default ink that only swaps the *unmodified default*, never
     a user's explicit color choice (`state/uiStore.ts`, `INK_FOR_THEME`).
  2. `Ctrl`+wheel zoom's `preventDefault()` silently failed because React
     attaches `onWheel` as a passive listener. Fixed by attaching a native,
     non-passive `wheel` listener instead (`components/Canvas/CanvasStage.tsx`).
  3. Alt-drag "resize from center" grew the box by the dragged delta instead
     of twice the dragged delta (caught by a unit test before it reached
     manual QA, then confirmed fixed live). Fixed in
     `engine/elements/resize.ts`.
  4. A testing-only artifact (not a product bug): synthetic `PointerEvent`s
     with an arbitrary `pointerId` make `setPointerCapture` throw in this
     browser environment; using `pointerId: 1` resolved it. Documented in
     `testing-strategy.md` so it isn't mistaken for an app defect in future
     sessions.
- **Remaining**: alignment/snap guides and snap-to-grid are not implemented
  (see `implementation-plan.md`).
- **Next action**: persistence and file operations.

## Entry 4 — Persistence and file operations (Phase 6)

**Status**: Completed

- **Implemented**: IndexedDB wrapper and debounced autosave/restore
  (`persistence/db.ts`, `persistence/autosave.ts`), PNG/SVG/JSON export and
  JSON import (`persistence/exportImport.ts`), image insertion with blob
  storage (`persistence/imageImport.ts`).
- **Tested**: autosave-and-restore verified across both a full page reload and
  a dev-server restart (the scene and its ids survived identically); export
  functions checked for actual content (JSON round-trips through the parser,
  SVG contains the expected markup, PNG blob is non-empty and composites a
  background color correctly); import validated against a malformed/foreign
  JSON file (rejected with a clear message) as well as a real exported file.
- **Remaining**: import is scoped to Sketchbin's own JSON format only (see
  `implementation-plan.md` Phase 6 note) — no third-party file-format import.
- **Next action**: advanced features / polish.

## Entry 5 — Advanced features & responsive polish (Phase 7)

**Status**: In progress (see `implementation-plan.md` Phase 7 table for the
item-by-item breakdown — most core items are Done; alignment guides,
snap-to-grid, a command palette, and a dedicated touch-optimized mobile layout
are Not started)

- **Implemented this pass**: arrow-to-shape binding (create + follow-on-move,
  with documented simplifications), double-click-to-add-a-shape-label text,
  dark/light theme including theme-aware canvas background and default ink,
  a toggleable grid, and a responsive fix for the toolbar at narrow viewports.
- **Tested**: binding verified both via unit test and a live move-and-
  re-anchor check; the 375px-viewport toolbar overflow was found, fixed, and
  reconfirmed by scrolling the fixed toolbar and screenshotting that every
  tool remained reachable.
- **Problems encountered**: the toolbar's fixed-width row of 11 buttons
  overflowed and was entirely unreachable at a 375px mobile width. Fixed with
  a horizontally scrollable toolbar container and by hiding the decorative
  brand label below 640px (`components/Toolbar/Toolbar.module.css`,
  `components/Layout/AppShell.module.css`).
- **Next action**: see `implementation-plan.md`'s "what would come next"
  list — alignment guides first, then an automated end-to-end test suite.

## Entry 6 — Documentation

**Status**: Completed

- **Implemented**: this progress log plus `docs/architecture.md`,
  `docs/data-model.md`, `docs/rendering-engine.md`,
  `docs/state-management.md`, `docs/technical-decisions.md`,
  `docs/testing-strategy.md`, `docs/implementation-plan.md`, and the
  top-level `README.md`. All written from the actual, final code — not drafted
  ahead of implementation and left stale.
- **Next action**: none outstanding; see `implementation-plan.md` for
  recommended future work.

## Entry 7 — Hand-drawn rendering overhaul (RoughJS)

**Status**: Completed

- **Investigated**: direct user feedback that sketchy-mode shapes — the
  rounded rectangle in particular — looked poor (stiff, faceted corners, weak
  wobble).
- **Implemented**: replaced the original hand-rolled double-stroke jitter
  technique with [RoughJS](https://roughjs.com) for every `roughness:
  'sketchy'` shape, line, and arrowhead (`engine/render/roughOptions.ts`,
  rewritten `shapeRenderers.ts`, `sceneRenderer.ts` now owns one `RoughCanvas`
  per frame). `roughness: 'clean'` rendering is untouched. Rationale and the
  "why this isn't a reference-product-code dependency" reasoning is in
  `technical-decisions.md` §6.
- **Files**: `engine/render/roughOptions.ts` (new),
  `engine/render/shapeRenderers.ts` (rewritten), `engine/render/sketchy.ts`
  (trimmed to the clean-mode helpers it still provides),
  `engine/render/sceneRenderer.ts` (creates/threads the `RoughCanvas`),
  `package.json` (added `roughjs`).
- **Tested**: `tsc -b`, `npm test` (28/28 still pass — none of the engine
  logic the tests cover changed), `npm run build` (clean; bundle grew ~9KB
  gzip), and a live visual check in the browser (rectangle, diamond, ellipse,
  line, and arrow all redrawn, plus a hachure-filled rectangle) confirming a
  clearly improved, properly rounded, authentically hand-drawn result.
- **Remaining**: SVG export does not yet route through RoughJS's SVG mode, so
  exported SVGs are still clean vector shapes regardless of an element's
  `roughness` — listed as follow-up work.
- **Next action**: see Entry 8 for deployment.
