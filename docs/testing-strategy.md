# Sketchbin — Testing Strategy

## 1. Automated unit tests (Vitest)

`npm test` runs `vitest run` against the engine layer only — the parts of the
codebase with zero React/DOM dependency, so they test pure logic directly and
fast (the whole suite runs in well under a second). As of this writing: **28
tests across 5 files, all passing**.

| File | What it covers |
|---|---|
| `engine/geometry/__tests__/vector.test.ts` | `rotatePoint` (identity at angle 0, 90° rotation, inverse-rotation round trip), `distanceToSegment` (on-segment, perpendicular, clamped-beyond-endpoint, degenerate zero-length cases), `createSeededRandom` (determinism for a fixed seed, output range) |
| `engine/geometry/__tests__/bounds.test.ts` | `rotatedElementBounds` (unrotated passthrough, correct AABB growth for a 45°-rotated square), `normalizeRelativePoints` (recentering, minimum-size floor) |
| `engine/history/__tests__/historyManager.test.ts` | push/undo/redo round trip, redo-stack invalidation on a new push, `cancelLast`, undo-on-empty-stack, eviction at the configured size limit |
| `engine/elements/__tests__/resize.test.ts` | `resizeBox` for a single-edge handle, a handle that also moves the origin corner, aspect-ratio lock, the minimum-size floor, and resize-from-center (Alt-drag) |
| `engine/elements/__tests__/bindings.test.ts` | `createBindingForPoint`/`resolveBindingPoint` round-trip and out-of-bounds clamping, `computeBoundArrowUpdates` correctly re-anchoring a bound arrow after its shape moves, and a no-op case when nothing relevant moved |

These were not written as an afterthought: writing the resize-from-center test
is what caught a real bug (the Alt-drag "resize symmetrically about the
center" math was growing the box by the dragged delta instead of twice the
dragged delta) before it reached manual QA — the test, the fix, and its
confirmation in a live browser session are all part of this project's history,
not a retrofitted test suite written to match already-"working" code.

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

## 3. A real bug this process found and fixed

Testing `Ctrl`+wheel zoom turned up a genuine defect: React attaches `onWheel`
as a **passive** listener by default, so `event.preventDefault()` inside the
JSX `onWheel` handler silently failed (logged as "Unable to preventDefault
inside passive event listener invocation"), meaning the browser's own
page-zoom could fire alongside Sketchbin's canvas zoom. Fixed by attaching a
native, non-passive `wheel` listener in a `useEffect`
(`components/Canvas/CanvasStage.tsx`) instead of relying on React's synthetic
event. Confirmed fixed by checking the console was clean on a fresh page load
and re-verifying `Ctrl`+wheel zoom and plain-wheel pan both still worked
correctly afterward.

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
