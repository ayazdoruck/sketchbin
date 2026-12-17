# Sketchbin — Testing Strategy

## 1. Automated unit tests (Vitest)

`npm test` runs `vitest run` against the engine layer only — the parts of the
codebase with zero React/DOM dependency, so they test pure logic directly and
fast (the whole suite runs in well under a second). As of this writing: **53
tests across 8 files, all passing**.

| File | What it covers |
|---|---|
| `engine/geometry/__tests__/vector.test.ts` | `rotatePoint` (identity at angle 0, 90° rotation, inverse-rotation round trip), `distanceToSegment` (on-segment, perpendicular, clamped-beyond-endpoint, degenerate zero-length cases), `createSeededRandom` (determinism for a fixed seed, output range) |
| `engine/geometry/__tests__/bounds.test.ts` | `rotatedElementBounds` (unrotated passthrough, correct AABB growth for a 45°-rotated square), `normalizeRelativePoints` (recentering, minimum-size floor) |
| `engine/history/__tests__/historyManager.test.ts` | push/undo/redo round trip, redo-stack invalidation on a new push, `cancelLast`, undo-on-empty-stack, eviction at the configured size limit |
| `engine/elements/__tests__/resize.test.ts` | `resizeBox` for a single-edge handle, a handle that also moves the origin corner, aspect-ratio lock, the minimum-size floor, and resize-from-center (Alt-drag) |
| `engine/elements/__tests__/bindings.test.ts` | `createBindingForPoint`/`resolveBindingPoint` round-trip and out-of-bounds clamping, `computeBoundArrowUpdates` correctly re-anchoring a bound arrow after its shape moves, and a no-op case when nothing relevant moved |
| `engine/tools/__tests__/toolController.test.ts` | Drives `ToolController` directly (no DOM/React — see `architecture.md` §1): all four rectangle drag directions, zero-size click, negative coordinates, direction-independence under a stressed zoom+scroll viewport, the rotation/resize-handle zoom bug described below at zoom 1 / 2.37 / 0.35, group-resize at non-1 zoom, and reverse-drag parity for diamond/ellipse/line/arrow |
| `engine/geometry/__tests__/polygonShapes.test.ts` | `trianglePoints`/`starPoints` vertex shape, and — the important one — that a point in the **concave notch** between two star tips is correctly outside the shape (proves the hit-test isn't just a bounding-box check) |
| `engine/geometry/__tests__/hitTest.test.ts` | Locked-element semantics: `hitTestElement`/`hitTestElementFill` skip a locked element by default and find it with `includeLocked: true` (the context-menu path), unlocked elements are unaffected, and `elementsIntersectRect` (marquee) excludes locked elements |

These were not written as an afterthought. Two real bugs were caught this way
before (or instead of relying solely on) manual QA:

- The Alt-drag "resize symmetrically about the center" math was growing the
  box by the dragged delta instead of twice the dragged delta — caught by
  `resize.test.ts`, fixed, then confirmed live.
- Selection-handle hit-testing (`ToolController`) used fixed, un-zoomed
  constants for the rotation-handle offset and (less severely) the resize-
  handle radius, while the renderer that draws those same handles correctly
  divided both by zoom — meaning the rotation handle became unclickable at any
  zoom other than exactly 1.0. This was found during a deliberate, zoom-level
  audit of the rectangle/shape tools (triggered by a "fix the rectangle tool"
  request), not by accident, and is now covered by
  `toolController.test.ts` at three different zoom levels so it cannot
  regress silently again. Full root-cause writeup in `progress.md`'s Priority
  1 entry.

## 2. Manual / interactive verification

The full interaction surface was exercised against the real running app (Vite
dev server + the Browser pane's CDP-backed tooling), not just reasoned about.
Concretely verified this way, each via actual dispatched pointer/wheel/keyboard
events and store-state/pixel assertions (not visual inspection alone):

- Draw → select → move → resize → rotate, for shapes, lines, and freehand
- Multi-select via marquee (contain-based), group, select-via-any-group-member,
  ungroup
- Duplicate, delete, copy, paste (including the clipboard-permission-denied
  fallback path), select-all, arrow-key nudge (1px / 10px with Shift)
- Undo/redo across a mixed sequence of the above, including that a plain click
  with no drag does **not** create a no-op undo step
- Text tool: create, type, auto-resize to content, commit on blur
- Double-click to add a bound text label to a shape
- Arrow-to-shape binding: created on draw, and correctly re-anchors when the
  bound shape is moved
- Eraser tool
- Zoom (buttons, `Ctrl`+wheel, keyboard shortcuts, reset-to-100%, fit-to-screen)
  and pan (plain wheel, Space-held drag)
- Light/dark theme toggle, including that the default ink color (not existing
  elements) adapts
- PNG/SVG/JSON export (content-checked, not just "didn't throw") and JSON
  import/round-trip
- IndexedDB autosave-and-restore across a full page reload *and* a dev-server
  restart
- Keyboard-shortcuts and clear-canvas dialogs
- Narrow-viewport (375px) usability (see §4)
- Triangle/Star/Sticky-note drawing, including clicking in a star's concave
  notch to confirm it does *not* select the (transparent-fill) shape there
- Lock → left-click no longer selects it → right-click still does and offers
  "Unlock" → Delete (button and keyboard) skip it while locked
- Cut (`Ctrl+X` and the context-menu entry)
- Setting both arrowhead ends to "Arrow" with no selection, then drawing a new
  arrow, confirming it has arrowheads on both ends
- Canvas background: set a custom color, confirmed the live canvas repaints,
  confirmed it survives a reload, confirmed an exported PNG with no
  customization decodes to an actually-transparent pixel (not just "didn't
  throw" — see the bug noted in §3)
- The animation-system toggles and dialogs from Priority 2, re-confirmed
  still working after these changes

### A methodological note worth recording

Early in manual testing, several interactions (click-to-select,
click-to-deselect) appeared to silently fail when driven by a synthetic
`PointerEvent` with an arbitrary `pointerId`. Investigation traced this to
`canvas.setPointerCapture(pointerId)` throwing `NotFoundError: No active
pointer with the given id` for a pointer id Chrome's input pipeline had never
actually seen as "down" — a limitation of simulating pointer input via
`dispatchEvent` in this environment, not an application bug. Reusing
`pointerId: 1` (the id a real primary mouse/CDP-driven input uses) resolved it.
This is recorded here because it is a trap for anyone else black-box-testing
this app (or any canvas app using pointer capture) via raw synthetic events.

A second, related trap: after calling a store setter (e.g. `setViewport`)
from outside a React event handler, dispatching a synthetic pointer event
*in the same synchronous script* can still observe the *previous* render's
closure (`CanvasStage`'s `viewport` variable, captured at render time) if
React hasn't re-rendered yet — React does not re-render synchronously in
response to a Zustand `set()`. A short wait (even a plain `setTimeout`) between
changing shared state and dispatching the next interaction avoids false
negatives from this. This is exactly what produced an initially-terrifying
but ultimately spurious "coordinate conversion is completely broken at zoom"
result during the Priority 1 audit, before the wait was added and the result
reversed.

**A permanent dev-only QA hook**: `src/debug/devTools.ts`, installed from
`main.tsx`, exposes the live `sceneStore`/`uiStore` instances as
`window.__sketchbinDev` — but only when `import.meta.env.DEV` is true, so it
does not exist in a production build. Earlier sessions repeatedly added and
then manually removed an equivalent inline hook for one-off testing; given
how much more interactive QA this project now needs (cloud sync, auth,
collaboration), it was promoted to a small permanent, documented utility
instead. Importing the store modules a *second* time via a separate
`import()` call (e.g. from the browser console) instead of using this hook
creates a disconnected second store instance with its own in-memory state —
any mutation through it silently has no effect on the running app, which is
easy to mistake for a bug in the app itself. Always use
`window.__sketchbinDev`, never a fresh `import()`, when driving the app from
outside its own React tree.

## 3. Real bugs this process found and fixed

**Passive wheel listener.** Testing `Ctrl`+wheel zoom turned up a genuine
defect: React attaches `onWheel` as a **passive** listener by default, so
`event.preventDefault()` inside the JSX `onWheel` handler silently failed
(logged as "Unable to preventDefault inside passive event listener
invocation"), meaning the browser's own page-zoom could fire alongside
Sketchbin's canvas zoom. Fixed by attaching a native, non-passive `wheel`
listener in a `useEffect` (`components/Canvas/CanvasStage.tsx`) instead of
relying on React's synthetic event. Confirmed fixed by checking the console
was clean on a fresh page load and re-verifying `Ctrl`+wheel zoom and
plain-wheel pan both still worked correctly afterward.

**Zoom-unaware selection-handle hit-testing.** A dedicated audit of the
rectangle/shape tools across every zoom level (not just the default) found
that `ToolController`'s hit-testing for the resize handles, and especially the
rotation handle, used fixed scene-space constants that the renderer — drawing
the same handles — correctly divided by zoom. At zoom exactly 1.0 the two
computations agreed by coincidence, hiding the bug from all prior manual
testing; at any other zoom, the rotation handle in particular became
unclickable. Fixed in `engine/tools/toolController.ts`
(`handleHitRadius`/`handleRotationOffset`, both zoom-aware now) and locked in
by `toolController.test.ts` at three different zoom levels. Full writeup in
`progress.md`'s Priority 1 mission entry.

**PNG export's "transparent" option never actually produced a transparent
PNG.** `renderScene` always filled the export canvas with an opaque color
first; a separate compositing step was supposed to add a background "unless
transparent," but since the base was already opaque, that step could only
ever paint *underneath* already-opaque pixels — doing nothing visible. Found
while adding canvas background customization and testing export against it.
Fixed by giving `renderScene` a real "paint nothing" mode
(`canvasBackgroundColor: null` → `ctx.clearRect`) and removing the old
two-canvas compositing entirely. Verified by decoding an actually-exported
PNG in the browser (`createImageBitmap` → draw to a canvas → `getImageData`)
and confirming a pixel's alpha channel reads back as `0` — the first time
this project checked export correctness by decoding the output rather than
only checking that the export call didn't throw. Full writeup:
`technical-decisions.md` §13.

**A stale-closure bug in the resize-triggered redraw.** The `ResizeObserver`
callback in `CanvasStage.tsx` lived in a `useEffect` with an empty dependency
array (so it would only attach the observer once), but its closure captured
`elements`/`viewport`/etc. from *component mount time* — meaning resizing the
browser window after drawing anything could briefly repaint stale (even
empty) content, until the next unrelated state change corrected it. Found
while touching this file for the canvas-background option, not by deliberately
testing window resize — a reminder that `// eslint-disable-next-line
react-hooks/exhaustive-deps` is worth re-reading whenever a file it's in gets
touched again. Fixed by extracting a `draw()` (`useCallback`) that reads
`sceneStore`/`uiStore` fresh via `.getState()` every time it's called, used by
both the main draw effect and the resize observer, removing the need for the
eslint-disable on either.

## 4. Responsive / viewport testing

The app was tested at a 375×812 mobile viewport. This surfaced a real overflow
bug — the toolbar's fixed-width row of 11 tool buttons did not fit and spilled
off-screen with no way to reach the clipped tools. Fixed with a horizontally
scrollable toolbar container (`overflow-x: auto`, `flex-shrink: 0` on each
button) plus hiding the purely decorative brand label below 640px width, and
reconfirmed by scrolling the toolbar programmatically and screenshotting that
every tool (including ones originally off-screen) was reachable. This
satisfies the brief's baseline "different viewport sizes remain usable"
requirement; a fully touch-optimized mobile layout (e.g., a bottom sheet
properties panel, touch-specific gesture handling) is explicitly **not**
attempted and is listed as future work in `progress.md` — the baseline bar is
"usable," not "mobile-native polished."

## 5. What is not covered, and why

- **No component/integration test runner (React Testing Library, Playwright,
  etc.) is wired up.** All interactive verification in this project was done
  directly against a live browser instance via the tooling available in this
  session, which is thorough but not repeatable by a CI pipeline. Adding a
  Playwright suite that encodes the manual scenarios in §2 as automated,
  CI-runnable tests is the top recommended next step — see `progress.md`.
- **No visual regression testing.** The sketchy-render output is intentionally
  a little randomized per element (seeded, but still); pixel-diff testing
  would need a fixed-seed, zero-jitter rendering mode to be meaningful.
- **No load/stress testing** of very large scenes (hundreds of elements). The
  rendering and history approach are both O(scene size) per redraw/snapshot by
  design (see `technical-decisions.md` §4), which is appropriate for this
  product's target scale but has not been benchmarked at an upper bound.
