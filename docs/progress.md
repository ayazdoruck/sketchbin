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

## Entry 8 — Attribution, GitHub, and Vercel deployment

**Status**: Completed (GitHub) / **Blocked** (automated Vercel deployment —
see below; a one-click manual step remains)

- **Implemented**: a "Made by @ayazdoruck" credit linking to
  `https://ayazdoruck.site` (`target="_blank"`, `rel="noopener noreferrer"`),
  added in two places: a persistent top-right pill in `AppShell.tsx` and an
  entry in the app menu in `StatusBar.tsx`. Initialized git, committed the
  full project, created the public GitHub repository
  `ayazdoruck/sketchbin` (via `gh repo create`, under the already-authenticated
  `ayazdoruck` account), and pushed `main`.
- **Tested**: `tsc -b` clean; verified in-browser that the credit link
  renders correctly and its `href`/`target`/`rel` are exactly as intended.
- **Problems encountered**: deploying to Vercel via the available Vercel MCP
  tools failed consistently with `403 forbidden — You don't have permission
  to create the project`, on every variant tried: linking the GitHub repo
  (`create_git_project`), creating a bare project in the team scope
  (`create_project` with `teamId`), and creating one in the default/personal
  scope (same call without `teamId`). `list_projects`/`list_teams` succeeded
  (read access is fine; e.g. 13 existing projects were visible under the
  team), isolating the restriction specifically to project *creation* — most
  likely a deliberate scope limitation on the Claude-Vercel integration grant
  for this account, not a code or configuration issue in Sketchbin itself.
  The CLI fallback the error suggested requires an interactive browser
  OAuth login, which isn't possible in this non-interactive session, so it
  was not attempted rather than left half-done.
- **Remaining**: the GitHub repository is live and deploy-ready — Vercel's own
  "Import Project" flow auto-detects Vite from `package.json`/
  `vite.config.ts` with zero configuration needed. One manual step finishes
  this: at vercel.com/new, import `ayazdoruck/sketchbin` and click Deploy (or
  grant the Claude-Vercel integration project-creation permission and ask for
  this step to be retried).
- **Next action**: none from this session's side; the manual import step
  above is the only remaining action, and is the user's to take (or to
  re-delegate once broader Vercel permission is granted).

---

# Master Product Enhancement Mission

Starting here, progress is tracked against the mission's own Priority 1–6
phases. The mission is explicit that work should proceed in controlled phases
rather than attempting everything at once — each phase below is reported
separately, honestly, as it is actually completed.

## Priority 1 — Stabilization

**Status**: Completed

### 1. Audit performed

Re-inspected the existing codebase (`src/engine/**`, `src/state/**`,
`src/components/**`), confirmed `tsc -b` / `npm test` / `npm run build` were
all clean at the start of this phase, and added a permanent (dev-only,
`import.meta.env.DEV`-gated, dead in production) debug hook,
`src/debug/devTools.ts`, exposing the live `sceneStore`/`uiStore` instances on
`window.__sketchbinDev`. This was necessary because importing the store
modules a second time from outside the app's own module graph (e.g. from a
browser-console `import()`) creates a *second, disconnected* store instance —
a trap worth documenting so a future session doesn't waste time on it, same as
the pointer-id lesson in the existing "methodological note" below.

### 2. Rectangle tool — investigated, one real bug found and fixed

Rather than assume a cause, every scenario the mission lists was actually
exercised against the running app via real dispatched pointer events and
store-state assertions:

- All four drag directions (top-left→bottom-right, the reverse, and both
  single-axis reversals) — **correct**, identical resulting geometry.
- Zero-size click (no drag) — **correct**, falls back to a sensible default
  size.
- Negative scene coordinates (reached by panning/zooming first) — **correct**.
- Different zoom levels and after panning — **one real bug found here**.
- Resizing and moving after creation — **correct**.
- Multi-element (group) resize — **correct**, including at non-1 zoom.
- Rotation — **one real bug found here** (see below).
- Undo/redo integration — **correct** (already covered by the previous
  session's manual verification and is now additionally covered by the new
  automated suite's setup/teardown of scene state).

**The actual bug**: `ToolController`'s selection-handle hit-testing
(`startSelectionDrag` and `getCursorHint` in `engine/tools/toolController.ts`)
hit-tested the resize handles and, much more severely, the **rotation
handle**, using fixed screen-space-style constants (a radius of `10` scene
units, and the raw `ROTATION_HANDLE_OFFSET` constant of `30`) that were never
divided by the current zoom level — while the selection overlay that *draws*
those same handles (`engine/render/sceneRenderer.ts#drawSelectionOverlay`)
correctly divides both by zoom. At zoom exactly 1.0 the two computations
happen to agree, which is exactly why this was never caught during the
previous session's manual testing (always done at the default zoom): at any
other zoom, the drawn rotation handle and the hit-tested rotation handle were
at two different scene-space positions (the gap grows with zoom — e.g. at
zoom 2.37 the drawn handle sits ~12.7 scene units above the shape while the
hit-test was still looking ~30 units above it), so clicking the visible handle
at any non-default zoom silently failed to start a rotation. The resize
handles had the same class of bug but were masked by an overly generous fixed
radius at most zoom levels — meaning their hit area quietly grew or shrank
out of sync with their drawn size instead of failing outright.

**Fix**: `engine/tools/toolController.ts` now computes
`handleHitRadius(zoom)` and `handleRotationOffset(zoom)` — both dividing by
the live `uiStore` zoom, mirroring the renderer's own formulas exactly (plus a
small constant padding on the hit radius for a comfortable, slightly more
forgiving click target than the drawn handle, which is normal hit-target UX
practice). Both call sites were updated.

**Other shape tools**: diamond, ellipse, line, and arrow share the exact same
`ToolController` code paths for drag-direction handling (they only differ in
which element factory is called), so as expected they were unaffected by
geometry bugs — verified directly rather than assumed, via the same
reverse-drag test for each.

**Performance**: 300 hachure-filled RoughJS rectangles were added directly to
the scene and redrawn with no console errors and no visible artifacts — a
basic sanity check, not a rigorous benchmark (see `testing-strategy.md` for
what remains unbenchmarked).

### 3. Regression tests added

`src/engine/tools/__tests__/toolController.test.ts` (new) exercises
`ToolController` directly — no DOM, no React, just the store + controller,
which is possible precisely because the engine layer has no framework
dependency (see `architecture.md` §1). It covers: all four rectangle drag
directions, the zero-size-click case, negative coordinates, direction-
independence at a stressed zoom+scroll viewport, the rotation-handle bug at
zoom 1 / 2.37 / 0.35 (all three would have failed before the fix — zoom 1 is
kept as a baseline to prove the test itself is correct, not just order-
dependent), group-resize at a non-1 zoom, and reverse-drag parity for
diamond/ellipse/line/arrow. Full suite: **43/43 passing** (28 from the
previous session plus 15 new).

### 4. Files changed

`src/engine/tools/toolController.ts` (bug fix),
`src/engine/tools/__tests__/toolController.test.ts` (new),
`src/debug/devTools.ts` (new), `src/main.tsx` (installs the dev tools hook).

### 5. Next action

Proceed to Priority 2 (product experience: animation system, UI polish,
responsive layout, themes) — see the next entry.

## Priority 2 — Product Experience (animation system)

**Status**: Done for the surfaces that currently exist; Not started for
surfaces (dashboard, navigation, sidebar) that depend on Priority 3

### 1. What was built

A CSS-first global animation system — no animation library added. Full
writeup in `docs/animation-system.md`; summary:

- **Design tokens**: separate duration (`--sb-duration-fast/base/slow`) and
  easing (`--sb-ease-standard/decelerate/accelerate/spring`) tokens in
  `styles/tokens.css`, with the pre-existing combined `--sb-transition-fast/
  base` shorthands now built from them instead of hardcoded.
- **Reduced motion**: three layers — token collapse under
  `prefers-reduced-motion` or an explicit `[data-motion='reduced']`
  attribute, a universal `!important` guard in `global.css` as a backstop,
  and `usePresence` skipping its own JS timing entirely when active. A new
  **"Reduce motion" toggle** in the app menu (`system` / explicit
  override), persisted to `localStorage` alongside the theme preference
  (new: `state/localPrefs.ts` — theme itself is now also persisted across
  reloads, which it previously was not).
- **The presence pattern**: `hooks/usePresence.ts` gives any conditionally-
  rendered element a real open *and* close animation (React alone only gives
  you "mount," never "animate out, then unmount"). Applied to: both dialogs
  (`DialogHost.tsx`), the context menu, the app-menu dropdown
  (`StatusBar.tsx`), the properties panel, and the toast notification.
- **Mount animations**: the toolbar and both bottom status-bar islands
  animate in once on load (`animation: ... both`, not a transition, since
  they have no close state).
- **Micro-interactions**: press-scale feedback on icon buttons, a transition
  on `:focus-visible`'s outline, shared `.sb-spin`/`.sb-pulse` loading
  utility classes.
- **New save-status indicator** (`components/SaveStatus/
  SaveStatusIndicator.tsx`): Saving…/Saved/Save failed, reflecting a new
  `uiStore.saveStatus` state machine driven by `persistence/autosave.ts`.
  Deliberately shaped so Priority 3's cloud sync extends this same concept
  (adding offline/sync-pending states) instead of replacing it.

### 2. A real inefficiency fixed in passing

While wiring the save-status indicator into `autosave.ts`, noticed the
existing autosave subscription fired on *any* `sceneStore` change — including
a pure selection change that touches no drawing content — scheduling a
debounced write that would re-save identical data. Tightened the subscription
to compare `elements`/`elementOrder` specifically (mirroring the pattern the
`uiStore` viewport subscription already used), directly in service of the
mission's "avoid unnecessary database writes" requirement. Also guarded
against overlapping saves (a new save now awaits any save already in flight
before writing, rather than racing it).

### 3. Tested

`tsc -b` / `npm test` (43/43, unchanged — this phase touched no engine logic)
/ `npm run build` clean (bundle grew ~1KB JS / ~0.8KB CSS gzipped — the
animation system added negligible weight, as expected for a CSS-only
approach). Manually verified in the browser: dialog open/close, context-menu
open/close at the click point, app-menu open/close with the new "Reduce
motion" item (toggled on and off, confirmed `data-motion` attribute and the
`--sb-duration-fast` computed value actually collapse to `0.01ms`), properties
panel appearing/disappearing with a selection, and the save-status indicator
showing "Saved" after a scene change.

### 4. Files changed

New: `src/hooks/usePresence.ts`, `src/state/localPrefs.ts`,
`src/components/SaveStatus/SaveStatusIndicator.{tsx,module.css}`,
`docs/animation-system.md`. Modified: `styles/tokens.css`, `styles/
global.css`, `state/uiStore.ts`, `persistence/autosave.ts`,
`components/Dialogs/DialogHost.tsx` + `Dialog.module.css`,
`components/ContextMenu/ContextMenu.{tsx,module.css}`,
`components/StatusBar/StatusBar.{tsx,module.css}`,
`components/PropertiesPanel/PropertiesPanel.{tsx,module.css}`,
`components/Layout/AppShell.{tsx,module.css}`,
`components/Toolbar/Toolbar.module.css`, `components/icons.tsx` (added
`SpinnerIcon`/`AlertIcon`), `App.tsx` (applies `data-motion`).

### 5. Remaining for Priority 2

UI redesign (if any is judged necessary — none was forced through for its
own sake this pass), dashboard/navigation/sidebar animations (blocked on
Priority 3 existing), a dedicated mobile interaction redesign (current
responsive support is the prior session's baseline toolbar-scroll fix, not a
touch-first redesign), interface density setting, full appearance settings
panel.

### 6. Next action

Priority 3 (accounts and cloud) is the next major phase, and requires the
backend/database decision to be confirmed with the user first (per the
mission's own rule) plus real Supabase project credentials before anything
in it can be honestly claimed as working. In the meantime, further Priority 2
polish or a start on Priority 4 items that don't depend on accounts (e.g.
additional shape tools, cut, canvas background customization) can continue.

## Priority 4 — Drawing Features (account-free subset)

**Status**: Done for the items taken on this pass; see `feature-inventory.md`
Priority 4 table for the full, item-by-item status including what's still
Not started (polygon, frame, alignment guides, rulers, templates, library,
command palette — intentionally deferred, not attempted shallowly).

### 1. New shapes: Triangle, Star, Sticky Note

Triangle and Star are new element types sharing geometry through
`engine/geometry/polygonShapes.ts` (vertex lists consumed by both the
renderer and hit-testing, so they can never disagree — important for the
Star, which is concave). Sticky Note is a preset-styled `RectangleElement`,
not a new type. Circle and rounded-rectangle were judged already covered
(Shift+Ellipse; the existing `roundness` property) and were not given
redundant dedicated tools. Full reasoning in `technical-decisions.md` §12.

**Tested**: new unit tests (`polygonShapes.test.ts`, including a test that
specifically asserts a point in the star's concave notch is correctly
*outside* the shape — proving the hit-test isn't just a bounding-box check)
plus live browser verification of drawing, selecting (including the
notch-exclusion case), and styling all three.

### 2. Lock / Unlock

Properties panel + right-click menu, both ways. The real design question was
hit-testing: a locked element must be unselectable by ordinary click/marquee
(the whole point of locking) but still *must* be reachable by right-click, or
there'd be no way to ever unlock it again. `hitTest.ts`'s functions gained an
`includeLocked` parameter for exactly this; `elementsIntersectRect` (marquee)
and the Delete key/button now also skip locked elements. New regression
tests: `geometry/__tests__/hitTest.test.ts`. Verified live: locked an
element, confirmed left-click could no longer select it, confirmed
right-click still could and offered "Unlock", confirmed Delete (both the
button and the keyboard shortcut) skip it while locked.

### 3. Cut

`Ctrl+X` and a right-click "Cut" entry — copies to clipboard, then deletes
(skipping any locked elements in the selection, consistent with Delete).

### 4. Double arrow, and a dead-control bug it surfaced

Implemented as general "Arrowhead start"/"Arrowhead end" properties-panel
controls rather than a dedicated toolbar tool (reasoning in
`technical-decisions.md` §11) — setting both ends to "Arrow" gives a double
arrow. Building this surfaced a real pre-existing bug: the "Arrowhead end"
control was visible and clickable with the Arrow tool active and nothing
selected, but silently did nothing in that state. Fixed by extending
`uiStore.style` with `startArrowhead`/`endArrowhead` defaults and routing both
controls through the same `applyStyle` path every other style control uses.
Verified live: set both to "Arrow" with no selection, drew a new arrow,
confirmed it had arrowheads on both ends.

### 5. Canvas background customization — and a real PNG-export bug it surfaced

Preset swatches + a custom color picker in the app menu
(`sceneStore.canvasBackgroundColor`, 'transparent' = follow the theme),
persisted with autosave and exported/imported with `.sketchbin.json` files
(optional on read, for backward compatibility with files saved before this
existed).

Investigating how this should interact with PNG/SVG export surfaced a real,
previously-unnoticed bug: `exportToPng`'s "transparent background" option had
never actually worked — `renderScene` always filled the export canvas with an
opaque color first, so the separate compositing step that was supposed to add
a background "unless transparent" could only ever paint *under*
already-opaque pixels, doing nothing visible. Every "transparent" PNG export
had silently been an opaque, light-paper-colored image. Fixed by giving
`renderScene` a real "paint nothing" mode (`canvasBackgroundColor: null` →
`ctx.clearRect`) and having export use it directly instead of the old
two-canvas compositing dance. Verified by decoding an actually-exported PNG
in the browser and reading a pixel's alpha channel back as `0` — not just
checking that export didn't throw. Full writeup: `technical-decisions.md` §13.

### 6. Coordinate readout

A live cursor-position pill (scene coordinates, rounded to whole units) above
the zoom control, shown only while the pointer is over the canvas. Updated by
writing directly to a DOM text node on pointer move rather than through React
state/props, since re-rendering React on every mouse move for a single text
value would be wasteful — `CanvasStage.tsx`.

### 7. A real stale-closure bug fixed while touching `CanvasStage.tsx`

While threading the new canvas-background option through the render path,
noticed that the window-resize-triggered redraw (`ResizeObserver` callback)
had an empty `useEffect` dependency array and therefore captured `elements`/
`viewport`/etc. from *component mount time* — meaning resizing the browser
window after editing a drawing could briefly repaint stale (even empty)
content until the next unrelated state change corrected it. Refactored both
the main draw effect and the resize observer to call a shared `draw()`
(`useCallback`) that reads `sceneStore`/`uiStore` fresh via `.getState()`
every time it runs, rather than from closed-over React props — correct
regardless of which effect or when it fires, and removes two
`eslint-disable-next-line react-hooks/exhaustive-deps` comments that had been
masking the real issue.

### 8. Tested

`tsc -b` / `npm test` (53/53 — 5 new tests from `polygonShapes.test.ts`, 5
from `hitTest.test.ts`) / `npm run build` clean. Extensive live-browser
verification per section above, including two findings (PNG transparency,
resize staleness) that would not have been caught by type-checking or the
existing test suite alone.

### 9. Files changed

New: `engine/geometry/polygonShapes.ts` (+ test), `geometry/__tests__/
hitTest.test.ts`. Modified: `types/elements.ts` (Triangle/Star types),
`engine/elements/factory.ts` (createTriangle/createStar/createStickyNote,
arrowhead defaults), `engine/geometry/{vector,hitTest}.ts` (pointInPolygon,
includeLocked), `engine/render/{shapeRenderers,sceneRenderer}.ts`
(drawTriangle/drawStar, canvasBackgroundColor, shared drawPolygonShape),
`state/{sceneStore,uiStore}.ts`, `persistence/{db,autosave,exportImport}.ts`,
`components/icons.tsx`, `components/Toolbar/Toolbar.tsx`,
`components/PropertiesPanel/PropertiesPanel.tsx`,
`components/ContextMenu/ContextMenu.tsx`,
`components/StatusBar/StatusBar.{tsx,module.css}`,
`components/Canvas/CanvasStage.{tsx,module.css}`,
`components/Dialogs/DialogHost.tsx`, `hooks/useKeyboardShortcuts.ts`.

### 10. Next action (superseded — see below)

Remaining Priority 4 items (polygon tool, frame, alignment/snap guides,
rulers, templates, reusable library, command palette) or proceed to Priority
3 once backend credentials are available — whichever the user prefers next.

## Priority 4 (continued) — Command Palette

**Status**: Done. First of the remaining deferred Priority 4 items.

### 1. What was built

`Ctrl+K` opens a command palette (`components/CommandPalette/`) listing
every tool switch, edit action, view action, file action, and help action
the app exposes, grouped under Tool/Edit/View/File/Help headers with a
fuzzy (substring, whitespace-split, all-terms-must-match) search box on top.
`commands.ts` exports `buildCommands()`, which takes a fresh snapshot of
`sceneStore`/`uiStore` each time the palette opens and conditionally
includes selection-dependent commands (Copy/Cut/Duplicate/Delete/Lock-
Unlock/Group/Ungroup/layer-ordering) only when they'd apply — the same
pattern `ContextMenu` already used, now shared in spirit though not in code
(the two components' conditions are small enough that extracting a shared
helper would be more indirection than the duplication it removes).

The import-file-picker logic that used to live only inside `StatusBar`'s
app menu was pulled out into `persistence/importFlow.ts`
(`openSketchbinFilePicker()`) so the palette's "Open Sketchbin file" command
and the app menu's identical entry share one implementation instead of two
copies of the same file-picker/parse/remap logic.

### 2. A deliberate keyboard-handling split

The app's global shortcut hook (`useKeyboardShortcuts`) skips every keydown
event whose target is an editable element (`isEditableTarget`), by design —
so that typing in a text field never accidentally triggers a tool-switch
shortcut. That same guard means it cannot handle Escape/ArrowUp/ArrowDown/
Enter while focus is inside the palette's own search input. The palette
therefore owns its own local `onKeyDown` for those four keys; the global
hook still owns `Ctrl+K` itself (open/toggle) and the Escape *priority
chain* when focus is elsewhere (checked first against
`ui.commandPaletteOpen`, ahead of the context-menu/dialog/clear-selection
checks it already had).

### 3. Tested

`tsc -b` clean, `vitest run` 53/53 (unchanged — no new unit tests were
written for this component; its logic is thin glue over already-tested
store actions, verified instead through live interaction below). `npm run
build` clean.

Live browser verification: opened via `Ctrl+K`; typed "zoom" and confirmed
only the three zoom commands matched; `ArrowDown` moved the highlight from
"Zoom in" to "Zoom out"; `Enter` executed "Zoom out" and closed the palette
(zoom indicator went 100% → 80%, confirming the actual action ran, not just
the UI closing); reopened and clicked "Rectangle" by mouse — tool switched
and palette closed; drew a rectangle, reopened the palette, and confirmed
Copy/Cut/Duplicate/Delete/Lock selection/layer-ordering commands appeared
(and "Paste" did not, correctly, since something was selected); confirmed
Escape closes without running anything. No console errors at any point.

### 4. Files changed

New: `components/CommandPalette/{CommandPalette.tsx,commands.ts,
CommandPalette.module.css}`, `persistence/importFlow.ts`. Modified:
`state/uiStore.ts` (`commandPaletteOpen` state), `hooks/
useKeyboardShortcuts.ts` (`Ctrl+K` toggle, Escape priority), `components/
StatusBar/StatusBar.tsx` (shared import helper, menu entry), `components/
Layout/AppShell.tsx` (mounted), `components/Dialogs/DialogHost.tsx`
(shortcut-list entry), `components/icons.tsx` (`SearchIcon`).

### 5. Next action (superseded — see below)

Continue with the remaining deferred Priority 4 items: polygon tool next,
then rulers and alignment/snap guides, then templates; frame and a reusable
element library remain the most likely to stay deferred again if time runs
short, communicated honestly rather than shipped shallow.

## Priority 4 (continued) — Polygon tool

**Status**: Done.

### 1. What was built

A new `polygon` element type (`types/elements.ts#PolygonElement`) — a
regular N-sided shape, 3 to 12 sides, default 6 (hexagon), `sides` stored
per-element and user-adjustable. Follows the exact pattern Triangle/Star/
Diamond already established: `polygonShapes.ts#polygonPoints(box, sides)`
computes the vertex list once, consumed identically by the renderer
(`shapeRenderers.ts#drawPolygon`) and hit-testing (`hitTest.ts`), so render
and click-target can never disagree. Wired through every place the other
shape types touch: factory (`createPolygon`), tool controller dispatch, the
toolbar (new hexagon icon, `Y` shortcut), the command palette, the keyboard-
shortcuts dialog, and SVG export.

Unlike Star (fixed 5-point count, a deliberate scope decision — see
`technical-decisions.md` §12), Polygon's side count is exposed as a "Sides"
slider in the properties panel, shown whenever a polygon is selected or the
Polygon tool is active. Reasoning for the difference, and for why the side
count lives in `uiStore.polygonSides` as a sibling of `style` rather than
inside `StyleDefaults`, is in `technical-decisions.md` §14.

### 2. Tested

`tsc -b` clean. New unit tests added to the existing `polygonShapes.test.ts`
(vertex count per side count, center containment, and the shared apex-on-top
convention with `trianglePoints`) — 56/56 total, up from 53. `npm run build`
clean.

Live browser verification: pressed `Y`, confirmed the Polygon tool activated
and the Sides slider appeared (default 6); drew a hexagon and confirmed it
rendered with the correct hand-drawn styling and was selectable (Layer/
Actions sections appeared). Dragged the Sides slider to 9 and watched the
shape live-update to a nonagon. Verified undo/redo correctly treat a
sides change as its own history step — changed sides 9→4 via a *realistic*
pointerdown-then-input sequence (matching how the Opacity slider's existing
`onPointerDown`-begins/`onChange`-updates pattern is meant to be driven),
then confirmed `Ctrl+Z` reverted to `sides: 9` without deleting the element
(element count unchanged) and `Ctrl+Shift+Z` reverted forward to `sides: 4`
again — read directly from the live store via the dev hook
(`window.__sketchbinDev`) rather than inferred from screenshots alone.
(A first attempt at this check skipped the synthetic `pointerdown` entirely,
which meant no history entry was ever opened for that change and `Ctrl+Z`
instead undid the whole shape's creation — a test-harness mistake, not a
product bug; noted here since it's exactly the kind of synthetic-event
sequencing gotcha `testing-strategy.md` already warns about.) No console
errors throughout.

### 3. Files changed

Modified: `types/elements.ts` (`PolygonElement`), `engine/geometry/
polygonShapes.ts` (+ test) (`polygonPoints`), `engine/elements/factory.ts`
(`createPolygon`, side-count constants), `engine/render/{shapeRenderers,
sceneRenderer}.ts`, `engine/geometry/hitTest.ts`, `engine/tools/
toolController.ts`, `persistence/exportImport.ts` (SVG export), `state/
uiStore.ts` (`polygonSides`), `components/icons.tsx` (`PolygonIcon`),
`components/Toolbar/Toolbar.tsx`, `components/PropertiesPanel/
PropertiesPanel.tsx` (Sides slider), `components/CommandPalette/
commands.ts`, `components/Dialogs/DialogHost.tsx`.

### 4. Next action (superseded — see below)

Continue with the remaining deferred Priority 4 items: rulers and
alignment/snap guides next (the latter previously flagged as the
highest-value remaining gap for canvas usability), then templates; frame and
a reusable element library remain the most likely to stay deferred again if
time runs short.

## Priority 4 (continued) — Rulers

**Status**: Done.

### 1. What was built

Horizontal and vertical tick-marked ruler bars (`components/Canvas/
Rulers.tsx`), toggled via "Show/Hide rulers" in the app menu and command
palette (`uiStore.isRulersVisible`), same pattern as the existing grid
toggle. Each ruler is a small `<canvas>` drawing adaptive "nice" tick
spacing (1/2/5 × a power of ten, chosen so on-screen spacing between major
ticks stays roughly 80px regardless of zoom — the same idea chart axis
libraries use) with numeric labels at major ticks, the vertical ruler's text
rotated −90°.

**Layout decision**: rulers genuinely reserve screen space via a CSS grid
(`CanvasStage.module.css`'s `.stage` became a 2×2 grid: corner / h-ruler /
v-ruler / canvas-area) rather than overlaying on top of the drawable canvas.
This required pulling the existing `<canvas>` + `TextEditorOverlay` +
coordinate readout into a new inner `.canvasArea` wrapper div, and
retargeting the resize observer from the outer stage to that inner wrapper
— otherwise the canvas's own pixel size wouldn't shrink to make room for the
ruler strips, and (more importantly) the ruler strips would sit on top of
the canvas and silently swallow pointer events meant for drawing near the
edges.

### 2. Tested

`tsc -b` clean, 56/56 tests (unchanged — no new unit tests; the geometry is
a presentational tick-spacing calculation, not scene logic, and was verified
by eye instead). `npm run build` clean.

Live browser verification: toggled rulers on via the app menu, confirmed
both bars render with correct tick/label spacing at 100% zoom; confirmed the
canvas's own drawable area visibly shrank to make room (not just rulers
drawn on top). No console errors.

### 3. Files changed

New: `components/Canvas/{Rulers.tsx,Rulers.module.css}`. Modified:
`state/uiStore.ts` (`isRulersVisible`/`toggleRulers`), `components/Canvas/
CanvasStage.{tsx,module.css}` (grid restructure), `components/StatusBar/
StatusBar.tsx`, `components/CommandPalette/commands.ts`.

## Priority 3 — Accounts and Cloud

**Status**: Done for the slice taken on (email/password auth + one-drawing
cloud sync); see `feature-inventory.md`'s Priority 3 table for the full
breakdown of what's built vs. not (Google sign-in, cloud image storage, a
multi-drawing dashboard are explicitly deferred, not attempted shallowly).

Began only after the user supplied real Supabase credentials and had
already chosen and provisioned the backend themselves (project `sketchbin`,
schema, RLS, and storage bucket all pre-built) — per the mission's own rule,
this was still explained back in Turkish before implementation started,
covering the client-side architecture being proposed (opt-in auth, cloud
sync layered on the existing local autosave, version-based conflict
handling) since the user's message was a direction to proceed, not a
request to design the backend from scratch.

### 1. What was built

`.env`/`.env.example` (real secrets never committed — `.gitignore` updated),
`@supabase/supabase-js`, `lib/supabaseClient.ts` (degrades to local-only if
unconfigured), `state/authStore.ts`, an opt-in sign-in/sign-up dialog
(`components/Auth/`), and `persistence/cloudSync.ts` (push/pull layered on
the existing local autosave, version-gated optimistic concurrency, a
conflict dialog for genuine divergence). Full design rationale in
`authentication.md` and `cloud-sync.md`; schema details (verified directly
against the live Supabase project, not assumed) in `database-schema.md`.

### 2. Two real bugs found and fixed via live testing

Both are documented in depth in `authentication.md` §4 and `cloud-sync.md`
§3–4 — summarized here:

- **A stale global "awaiting email confirmation" flag** leaked across
  dialog opens, showing a blank email in the "check your email" message on
  a later, unrelated sign-in attempt. Fixed by moving it to local component
  state (naturally resets on remount) instead of global store state.
- **A React StrictMode double-invoke race** in two of `App.tsx`'s effects
  (auth init and autosave) left duplicate subscriptions running — observed
  as the cloud drawing's `version` jumping by 2 for one real edit, and by 1+
  on a plain reload with zero changes, both confirmed via direct SQL
  inspection of the live `drawings` table rather than assumed from the UI.
  Fixed with the standard "cancelled flag" pattern so an effect's async
  completion can't act after its own cleanup has already run.
- A **third, design-level issue** (not a StrictMode artifact): reconcile
  originally compared the cloud row's `updated_at` against local IndexedDB's
  timestamp to decide "which side is newer," which falsely flagged a
  conflict on nearly every reload — the local (500ms) and cloud (1500ms)
  autosave pipelines persist the same edit at genuinely different times, so
  comparing their timestamps doesn't mean what it looks like it means. Fixed
  by tracking the last cloud `version` this device has actually synced
  (persisted in `localStorage`, not just in memory) and comparing versions
  instead — see `cloud-sync.md` §4 for the full reasoning.

### 3. Tested — against the real Supabase project, not assumed

Sign-up (confirmed a real `auth.users` row + auto-created `profiles` row via
SQL), the "check your email" state, sign-in correctly rejected for an
unconfirmed account with Supabase's own error message, and — after the user
manually clicked the real confirmation email and confirmed it — a full
sign-in with session persistence across reload. Cloud push verified via
direct SQL inspection to increment `version` by exactly 1 for one real
edit (and by exactly 0 on a reload with no changes, confirming the
StrictMode fix held). Cloud pull verified as an honest fresh-device
simulation: signed out, cleared local IndexedDB and the sync-cache
`localStorage` keys, reloaded, signed back in — the drawing reappeared
automatically from the cloud with `cloudSyncStatus: 'synced'` and no
console errors.

**Not tested**: Google/OAuth sign-in and password reset (neither is built),
and a true concurrent-edit conflict from two simultaneously open sessions
(the conflict *dialog* and its version-gating were verified directly via
the dev store hooks and SQL rather than by actually racing two browser
sessions against each other).

### 4. Files changed

New: `.env.example`, `lib/supabaseClient.ts`, `state/authStore.ts`,
`components/Auth/{AuthDialogContent.tsx,Auth.module.css}`,
`persistence/cloudSync.ts`, `docs/{database-schema.md,authentication.md,
cloud-sync.md}`. Modified: `.gitignore`, `package.json`, `App.tsx`,
`state/uiStore.ts` (`cloudSyncStatus`, `'auth'`/`'cloud-conflict'` dialog
types), `persistence/autosave.ts` (cloud push hook, StrictMode fix),
`components/StatusBar/StatusBar.tsx`, `components/CommandPalette/
commands.ts`, `components/Dialogs/DialogHost.tsx`, `components/SaveStatus/
SaveStatusIndicator.{tsx,module.css}`, `components/icons.tsx` (`UserIcon`),
`debug/devTools.ts` (exposed `auth` store for manual QA).

### 5. Next action (superseded — see below)

Password reset and a profile-editing UI are the smallest remaining gaps in
what's already built; cloud image storage (the bucket/RLS already exist)
and a real multi-drawing dashboard are the larger pieces of unfinished
Priority 3 scope. Otherwise, back to the remaining Priority 4 items
(alignment/snap guides, templates, frame, reusable element library) or
Priority 5 (collaboration) — whichever the user prefers next.

## Priority 4 (continued) — Alignment/snap guides

**Status**: Done for move; resize-time snapping and snap-to-grid
deliberately not attempted (see §4) rather than built shallow.

### 1. What was built

Smart guides while dragging a selection (`engine/geometry/snapping.ts`):
each candidate comparison uses the classic 9-point set per element (min/
center/max on each axis — the same set Illustrator/Sketch/Figma use), so a
dragged selection can snap to another element's left/center/right edge or
top/center/bottom edge, whichever is closest within a 6-screen-pixel
threshold (converted to scene units by dividing by zoom, the same pattern
hit-test tolerance already uses elsewhere). Both axes resolve independently
— a horizontal match doesn't block a vertical one in the same drag. Always
on; there's no setting to disable it, matching how every reference
implementation treats this (low-friction, only appears while actively
dragging).

Wired into `ToolController`'s existing `'move'` drag case: the tentative
`dx`/`dy` from the raw pointer delta gets a correction added from
`computeSnap`, and the matched guide lines are reported through a new
`onSnapGuidesChange` callback — the same pattern `onMarqueeChange` already
established for handing transient drag-only visuals from the controller up
to React state. `CanvasStage.tsx` mirrors the existing `marquee`/
`marqueeRef` dance for this (a ref synced from state, read inside the
imperative `draw()` so the stable `draw` callback doesn't need to be
recreated on every guide change) and `sceneRenderer.ts` draws them as
dashed lines in a dedicated per-theme accent color, distinct from the
selection color.

### 2. Tested

New unit tests (`engine/geometry/__tests__/snapping.test.ts`, 5 cases:
edge-to-edge, center-to-center on both axes, no-match returns zero
correction, closest-of-several-candidates wins, multiple elements sharing
one winning position each produce their own guide line) — 61/61 total, up
from 56. `tsc -b` and `npm run build` clean.

Live browser verification, driven through the real `ToolController` (not
just the geometry unit): drew two rectangles, selected the second and
dragged it so its left edge approached the first's left edge — confirmed
via the live store that it snapped to *exactly* x = 100 (not the raw
unsnapped ~103), confirmed the dashed guide line rendered mid-drag and
disappeared on release, confirmed `undo` reverts the whole move (snap
included) as a single step, and confirmed a drag ending far from anything
applies the raw, unsnapped delta with zero spurious correction. (Hit the
project's own documented `pointerId: 1` synthetic-event gotcha firsthand
while setting this test up — using other pointerIds made `setPointerCapture`
throw and silently drop the drag; corrected and re-ran clean.)

### 3. Files changed

New: `engine/geometry/snapping.ts` (+ test). Modified: `engine/tools/
toolController.ts` (snap correction in the `'move'` case,
`onSnapGuidesChange`), `engine/render/sceneRenderer.ts` (`snapGuides` in
`RenderOptions`, draw pass, per-theme `snapGuide` color),
`persistence/exportImport.ts` (passes `snapGuides: []` to the now-required
field), `components/Canvas/CanvasStage.tsx`.

### 4. What was deliberately not attempted

**Resize-time snapping**: dragging a resize handle doesn't snap to other
elements' edges. Doing this well means snapping the box's *size* as well as
position, which interacts with aspect-ratio-lock (Shift) and resize-from-
center (Alt) in ways that need their own careful design — attempting it
shallow risked a worse interaction than not having it, so it's left for a
later pass with its own explicit testing budget.

**Snap-to-grid**: the existing grid is purely visual; no snapping to its
lines was added. Combining grid-snap and element-snap well (which should
win when they disagree, whether they stack) is a small follow-up, not
attempted here to keep this pass's scope to what was actually tested.

### 5. Next action (superseded — see below)

Remaining Priority 4 items: templates next, then frame and a reusable
element library — the latter two are the most likely to stay deferred again
if time runs short, communicated honestly rather than shipped shallow.

## Priority 4 (continued) — Templates

**Status**: Done (3 starters).

### 1. What was built

`engine/templates/templates.ts` defines three starter templates — Flowchart
starter, Mind map, Kanban board — each a plain builder function returning
fresh `SketchElement`s (built from the existing factory functions, so they
get real ids via `generateId()` every call, not reused static ones) laid
out relative to `(0, 0)`. `engine/templates/insertTemplate.ts` offsets a
template to the center of whatever's currently visible in the viewport and
adds it to the scene — **additively**, never replacing existing content,
since Sketchbin has no per-document "new from template" concept and
silently clearing someone's drawing to drop in a template would be a bad
surprise. The inserted elements are selected afterward so the user can
immediately drag the whole thing into place.

UI: a "Templates" dialog (`components/Templates/`, same shared `Dialog`
shell as the sign-in dialog) listing each template as a card with its name
and a one-line description — no thumbnail preview image, which would need
rendering each template to an offscreen canvas; text-only is honest for
this pass rather than a half-built preview system. Reached from the app
menu and the command palette.

### 2. A real contrast bug, found via live testing

The first pass gave every piece of template text the same ink color as the
shape outlines (tracking the current theme, light ink in dark mode). That's
correct for text sitting directly on the canvas, but every label in these
templates sits *on top of* a light pastel box or sticky note — in dark
theme, that produced light text on a light background, unreadable. Caught
by actually looking at a live screenshot, not assumed from the code.

Fixed by giving labels a fixed dark ink by default (`LABEL_INK = '#211d14'`
in `templates.ts`), since every pastel box/sticky-note background these
templates use is light regardless of app theme — while the few labels that
*do* sit directly on the canvas (the flowchart's "Yes"/"No" captions beside
the arrows, the kanban lane headers over an unfilled lane outline) pass
`style.strokeColor` explicitly to keep tracking the theme correctly. Verified
both ways live: all three templates inserted fresh in both light and dark
theme, confirming every label reads clearly in both. Also confirmed (and
correctly did *not* try to fix) that toggling the theme *after* inserting a
template doesn't recolor it — expected, already-documented behavior
(`technical-decisions.md` §8), not something templates need to special-case.

### 3. Tested

`tsc -b` and `npm run build` clean; no new unit tests (the templates are
static layout data, not logic — verified by eye via live rendering instead,
which is what would actually catch a layout or contrast problem). Live
browser verification: inserted each of the three templates, confirmed
correct layout, arrow connections, and text contrast in both themes.

### 4. Files changed

New: `engine/templates/{templates.ts,insertTemplate.ts}`,
`components/Templates/{TemplatesDialogContent.tsx,Templates.module.css}`.
Modified: `state/uiStore.ts` (`'templates'` dialog type),
`components/Dialogs/DialogHost.tsx`, `components/StatusBar/StatusBar.tsx`,
`components/CommandPalette/commands.ts`, `components/icons.tsx`
(`TemplatesIcon`).

### 5. Next action (superseded — see below)

Frame and a reusable element library are the remaining Priority 4 items —
both are the most complex of what's left and the most likely to stay
deferred again if time runs short, communicated honestly rather than shipped
shallow. Otherwise, Priority 5 (collaboration) or further Priority 3 gaps
(password reset, cloud image storage) — whichever the user prefers next.

## Priority 4 (continued) — Frame

**Status**: Done for the core (grouping, naming, move-together, safe
deletion). Dynamic re-parenting, nested frames, resize-time re-evaluation,
and content clipping are explicitly not attempted — see §4.

### 1. What was built

A new `frame` element type (`FrameElement`, adds `name: string`) plus a new
`frameId: string | null` field on every `BaseElement` (default `null`).
Drawn with the Frame tool (`F`) exactly like a rectangle; on completion,
every existing element fully inside its final bounds gets `frameId` set to
the new frame's id (`ToolController#captureFrameChildren`) — membership is
assigned once, at creation time, not continuously recalculated afterward.

**Move-together**: selecting a frame (clicking its outline or any empty
space inside its bounds not covered by a member) and dragging it moves every
member along with it, while `selectedIds` holds only the frame itself — the
member elements never get their own selection outline, matching how Figma/
Excalidraw frames behave. Implemented by expanding the *drag bookkeeping*
map (`elementsStart`) with the frame's members in `startSelectionDrag`, via
a new `frameChildrenIds` helper in `sceneStore.ts` — deliberately not
expanding `scene.selectedIds` itself, which is what keeps the properties
panel and selection outline showing just the frame.

**Deleting a frame** removes only the frame; its former members' `frameId`
is cleared back to `null` rather than deleting them too — the least
surprising behavior, consistent with how ungrouping never deletes anything.

**Rendering and hit-testing both treat frames as "always behind everything
else,"** independent of their position in `elementOrder`: `sceneRenderer.ts`
draws all frames in a first pass, then every non-frame element on top in a
second pass; `ToolController#topHitAt` mirrors this by checking non-frame
elements first and only falling back to frames, so a click on a member
always resolves to the member even if the frame happens to be later in
`elementOrder` (which it usually is, since members are typically drawn
*before* the frame that gets wrapped around them).

A frame's own properties-panel entry gets a "Name" field (free text,
renames live, including the label drawn on the canvas) — the one
frame-specific control; everything else (stroke color/width/style/
roughness) reuses the existing generic controls, since `hasStroke`'s
condition already covers frames and `supportsBackground` already excludes
them (frames were deliberately left out of `isShape`).

### 2. Tested

New tests in the existing `engine/tools/__tests__/toolController.test.ts`
(4 cases, driven through the real `ToolController` with the same
pointerDown/Move/Up pattern the file's existing rectangle-drawing tests
use, not synthetic DOM events): an element fully inside a newly-drawn frame
gets `frameId` set; one outside does not; clicking a frame's empty interior
and dragging it moves both the frame and its member by the same delta while
`selectedIds` holds only the frame; deleting a frame un-parents its member
instead of deleting it. 65/65 total, up from 61. `tsc -b` and `npm run
build` clean.

Live browser verification (real pointer events through the actual DOM, not
just the unit tests above): drew a rectangle then a frame around it,
confirmed `frameId` assignment and the "Frame 1" name label rendering
correctly above the frame with the member drawn on top of it (not hidden
behind); selected the frame by clicking its empty interior and dragged it,
confirmed the member moved by the identical delta and only the frame shows
selection handles; renamed it via the properties panel's Name field and
watched the canvas label update live; confirmed `undo` reverts a rename in
one step; deleted the frame and confirmed the member survives with
`frameId` cleared; right-clicked a frame's empty interior and confirmed the
context menu opens against the frame (not nothing) with the normal
copy/cut/layer/lock/delete options. No console errors at any point.

### 3. Files changed

Modified: `types/elements.ts` (`FrameElement`, `frameId`),
`engine/elements/factory.ts` (`createFrame`, `frameId: null` default),
`engine/tools/toolController.ts` (frame creation dispatch,
`captureFrameChildren`, frame-aware `topHitAt`, move-drag expansion,
`nextFrameName`) (+ test), `state/sceneStore.ts` (`frameChildrenIds`,
un-parenting in `removeElements`), `state/uiStore.ts` (`'frame'` tool type),
`engine/geometry/hitTest.ts` (frame case), `engine/render/
{shapeRenderers,sceneRenderer}.ts` (`drawFrameElement`, behind-everything
render pass), `persistence/exportImport.ts` (SVG export), `components/
Toolbar/Toolbar.tsx`, `components/PropertiesPanel/
PropertiesPanel.{tsx,module.css}` (Name field), `components/CommandPalette/
commands.ts`, `components/Dialogs/DialogHost.tsx`, `components/icons.tsx`
(`FrameIcon`), `hooks/useKeyboardShortcuts.ts`.

### 4. What was deliberately not attempted

**Dynamic re-parenting**: dragging an element into an existing frame later
doesn't make it a member, and dragging a member out doesn't release it.
Membership is decided once, at the frame's creation. Doing this well needs
continuous containment checks during every move (not just frame moves),
careful handling when a frame and a non-member are both being dragged at
once, and a decision about partial overlap — real design work that would
have made this an even larger, riskier change; left for a later pass with
its own explicit testing budget rather than attempted shallow.

**Nested frames**: a frame can't be a member of another frame in any
special way (nothing prevents it structurally, since `frameId` exists on
every `BaseElement` including frames, but no UI or move/hit-test logic
accounts for it).

**Resize**: resizing a frame doesn't re-evaluate membership, so shrinking a
frame below a member's bounds leaves that member still parented (just no
longer visually contained) — one more reason dynamic re-evaluation was
scoped out rather than half-implemented.

**Clipping**: a frame never visually clips its members to its own bounds —
pure organizational grouping only, no overflow behavior.

### 5. Next action (superseded — see below)

Reusable element library is the last remaining Priority 4 item, and the
most likely to need its own scope-narrowing decision up front (same as
Frame did) rather than be built shallow. Otherwise, Priority 5
(collaboration) or further Priority 3 gaps (password reset, cloud image
storage) — whichever the user prefers next.

## Priority 4 (continued) — Reusable element library

**Status**: Done. This was the last item in Priority 4's original list —
see `feature-inventory.md` for the complete, now all-"Done" Priority 4
table.

### 1. What was built

A selection can be saved as a named, reusable item via a new "Save to
library" action (properties panel Actions row, and a command-palette entry,
both calling the same shared `persistence/library.ts#saveSelectionToLibraryInteractive`
so the logic exists in exactly one place) — positions are normalized
relative to the selection's own top-left corner before saving, the same
convention `engine/templates/templates.ts` already established for its
builders. Persisted in a new IndexedDB object store (`db.ts`, version
bumped 1→2; the existing scenes/files stores are untouched by the upgrade).

A "Library" dialog (menu + command palette) lists every saved item with its
name and element count; clicking one inserts it — additively, centered on
the current viewport, fresh ids, selected afterward — exactly mirroring how
`insertTemplate` behaves, since a library item *is*, structurally, a
user-authored template. A per-item delete button removes it from IndexedDB
and the list immediately. Deliberately **not** wiped by "Clear canvas" —
a saved component library is a personal collection meant to outlive any one
drawing, same reasoning as why clearing the canvas doesn't touch local
autosave's save status either.

Naming uses a plain `window.prompt`, not a custom modal — a one-off text
input didn't justify a whole new dialog component when the Library dialog
itself already covers viewing/inserting/deleting.

### 2. Tested

No new automated unit tests — `saveSelectionToLibrary`/`insertLibraryItem`
are thin glue over IndexedDB and the existing scene/viewport stores (the
same category as `cloudSync.ts`'s push/pull, which also wasn't unit-tested),
verified live instead, which is what would actually catch a wiring mistake
in code like this. `tsc -b` and `npm run build` clean; existing 65/65 suite
unaffected.

Live browser verification, driven through the real persistence functions
(exposed on the dev-only `window.__sketchbinDev` hook, same pattern already
used for the scene/ui/auth stores — see `debug/devTools.ts`): drew a
rectangle and an ellipse, selected both, saved them as "Two Shapes" —
confirmed via a direct IndexedDB read that positions were normalized
relative to their own bounding box, not left in absolute canvas
coordinates. Cleared the canvas, inserted the saved item back, confirmed it
reappeared with fresh element ids (not the originals), centered on the
viewport, with the original relative spacing between the two shapes
preserved, and both selected. Opened the Library dialog through the actual
UI (app menu), confirmed the saved item listed correctly with its element
count, confirmed clicking it closes the dialog and inserts a second copy
(ids distinct from the first insert's), confirmed the delete button removes
it and the dialog falls back to its empty state. No console errors.

### 3. Files changed

New: `persistence/library.ts`, `components/Library/
{LibraryDialogContent.tsx,Library.module.css}`. Modified: `persistence/db.ts`
(`LIBRARY_STORE`, `DB_VERSION` 1→2, CRUD functions), `state/uiStore.ts`
(`'library'` dialog type), `components/Dialogs/DialogHost.tsx`,
`components/StatusBar/StatusBar.tsx`, `components/CommandPalette/
commands.ts`, `components/PropertiesPanel/PropertiesPanel.tsx` (Save to
library action), `components/icons.tsx` (`LibraryIcon`), `debug/devTools.ts`
(exposed `library` functions for manual QA, same pattern as the stores).

### 4. What was deliberately not attempted

**Arrow bindings and text-container links are not remapped** when a library
item is inserted — only element `id` and `frameId` are. A saved group
containing a bound arrow will insert with that binding silently dropped
(the arrow keeps its shape but is no longer glued to anything) rather than
risk a stale reference pointing at a nonexistent element. Properly
preserving every reference type a saved group could contain is a larger,
separate problem than this pass's scope.

**No thumbnail previews** in the Library dialog, matching the same decision
already made for Templates — text-only (name + element count) is honest for
this pass rather than a half-built offscreen-render preview system.

### 5. Next action (superseded — see below)

All of Priority 4's originally-listed items are now built. Remaining open
work: Priority 5 (collaboration), or the Priority 3 gaps already on record
(password reset, profile editing, cloud image storage, a real multi-drawing
dashboard) — whichever the user prefers next.

## Priority 3 (continued) — Closing every remaining gap

**Status**: Done. Every item previously listed as a Priority 3 gap
(password reset, profile editing, cloud image storage, multi-drawing
dashboard) is now built and tested against the real Supabase project,
closing out Priority 3 before moving to Priority 5.

### 1. What was built

**Password reset**: "Forgot password?" on the sign-in form → email-only
request form → `authStore.ts#requestPasswordReset`
(`resetPasswordForEmail`). A `'PASSWORD_RECOVERY'` auth event (from
clicking the email link) sets `isPasswordRecovery`, which a small `App.tsx`
effect uses to force the sign-in dialog open into a dedicated "set a new
password" form (`updatePassword`). Full design in `authentication.md` §6.

**Profile editing**: a "Profile" dialog (display name + avatar URL, the
latter a plain link field, not an upload) backed by `authStore.ts
#updateProfile`. `authentication.md` §7.

**Multi-drawing dashboard**: "My Drawings" — list every cloud drawing the
account owns, create new, open a different one (replacing the local scene
and repointing the sync engine via the new `setCurrentDrawing`), rename,
soft-delete. `persistence/dashboard.ts`, `components/Dashboard/`.
`cloud-sync.md` §8, scope reasoning in `technical-decisions.md` §18.

**Cloud image storage**: image blobs upload to the `drawing-files` bucket
on push (`uploadImagesForPush`) and download-and-cache locally on pull
(`ensureImagesAvailableLocally`), used by both sign-in reconcile and the
dashboard's "open." `persistence/imageStorage.ts`. `cloud-sync.md` §7.

### 2. A real bug caught by testing, not just reading the code

The dashboard's drawing-title field was an uncontrolled `<input
defaultValue={...}>`. The first test of renaming (calling the DOM's
`.blur()` method directly rather than a real click-elsewhere) appeared to
show the rename completely failing — the server's title stayed unchanged.
Switching to a genuine interaction (clicking a different element to blur)
proved the rename itself worked correctly the whole time; the synthetic
`.blur()` call simply hadn't triggered React's synthetic `onBlur` the way
real browser focus-change behavior does. That detour surfaced a real,
separate problem worth fixing anyway: because the input was uncontrolled,
a *genuinely* failed rename (a real network error, say) would leave the
input silently showing text the server never accepted, implying success
that never happened. Fixed by keying the input on
`` `${drawing.id}-${drawing.title}` `` (forcing a remount — and therefore a
reset to the server-confirmed `defaultValue` — whenever the title actually
changes) and by having `renameDrawing` return `{ error }` so a real failure
surfaces via `setStatusMessage` instead of being swallowed. Full account in
`cloud-sync.md` §8.

### 3. Tested — against the real Supabase project throughout

Password reset: `requestPasswordReset` succeeds against the real project
(no error, "check your email" shown); the recovery-landing UI (forced
dialog, "set new password" form) was verified by setting
`isPasswordRecovery: true` directly on the live store via the dev hook,
since the actual email-click redirect needs Supabase dashboard
configuration (the Site URL / redirect allow-list) the user hasn't
finished yet — same caveat already on record for email confirmation.

Profile editing: updated both fields through the real dialog, confirmed
via direct SQL that the `profiles` row changed.

Dashboard: created a new drawing (canvas cleared, old drawing's content
confirmed untouched via SQL), drew in the new one (confirmed via SQL it
synced to the *new* row, not the old one), renamed through the real input
(confirmed via SQL), opened a different drawing from the list (confirmed
its content reappeared on canvas), deleted one (confirmed soft-deleted via
SQL, disappeared from the list).

Cloud image storage: created a test image element, confirmed via direct
SQL against `storage.objects` that its blob uploaded to the exact expected
path with correct mimetype/size. Then the same fresh-device honesty check
already established for drawing content: signed out, wiped local
IndexedDB (including the file-blob store this time) and the sync-cache
`localStorage` keys, reloaded, signed back in — the image reappeared,
and a direct `loadFileBlob` call confirmed it was genuinely re-cached
locally (same `fileId`, same byte size), not rendered from leftover
in-memory state.

No console errors across any of this session's testing.

### 4. Files changed

New: `persistence/{dashboard.ts,imageStorage.ts}`,
`components/Dashboard/{DashboardDialogContent.tsx,Dashboard.module.css}`,
`components/Auth/ProfileDialogContent.tsx`. Modified: `state/authStore.ts`
(`avatarUrl`, `isPasswordRecovery`, `requestPasswordReset`,
`updatePassword`, `updateProfile`), `state/uiStore.ts` (`'profile'`/
`'dashboard'` dialog types), `App.tsx` (forces the auth dialog open on
password recovery), `components/Auth/{AuthDialogContent.tsx,Auth.module
.css}` (reset-password mode, recovery form, "Forgot password?" link),
`persistence/cloudSync.ts` (`setCurrentDrawing`, `getCurrentDrawingId`,
image upload/download wiring in `pushNow`/`applyCloudRow`),
`components/{StatusBar/StatusBar.tsx,CommandPalette/commands.ts,
Dialogs/DialogHost.tsx,icons.tsx}`.

### 5. What's still honestly not done

Google/OAuth sign-in (needs credentials the user hasn't provided). The
password-reset email's redirect link needs the Supabase dashboard's Site
URL / redirect allow-list configured before the full click-through works
end to end — a user-side dashboard task, not a code gap. Real-time
collaboration is Priority 5, a separate mission phase, not attempted here.

### 6. Next action

Every Priority 3 gap on record is now closed. Next: Priority 5
(collaboration), per the user's stated plan to finish Priority 3 first.
