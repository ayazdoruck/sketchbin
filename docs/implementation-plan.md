# Sketchbin — Implementation Plan & Phase Status

This mirrors the roadmap phases from the project brief, with an honest status
per item. Status legend: **Done** / **Partial** / **Not started**.

## Phase 1 — Foundation — **Done**

Vite + React 19 + TypeScript (strict) project, design tokens
(`styles/tokens.css`), CSS Modules per component, floating-panel app shell
(`AppShell`), toolbar, canvas container, the two Zustand stores, initial
research/architecture documentation.

## Phase 2 — Drawing Engine — **Done**

Rectangle, diamond, ellipse, line, arrow, freehand draw, text — all
creatable, selectable, movable, resizable (including aspect-lock and
resize-from-center), rotatable, multi-selectable, deletable. Coordinate
transforms are centralized in `engine/geometry/viewport.ts` and
`shapeRenderers.ts#withElementTransform`, so every tool and every renderer
shares one definition of "rotated local space" — see `rendering-engine.md`.

## Phase 3 — Canvas Navigation — **Done**

Zoom in/out (buttons, keyboard, `Ctrl`+wheel to a cursor-anchored pivot),
pan (Hand tool, Space-held drag, plain wheel/trackpad scroll), reset-to-100%,
fit-to-screen, and a toggleable grid (`engine/geometry/viewport.ts`,
`engine/viewportActions.ts`).

## Phase 4 — Editing System — **Done**

Undo/redo (snapshot-based, see `technical-decisions.md` §4), the full
keyboard-shortcut set in `hooks/useKeyboardShortcuts.ts`, copy/paste
(clipboard-API with an in-memory fallback — see `utils/clipboard.ts`),
duplicate, delete, select-all, group/ungroup (with click-one-member-selects-
the-group expansion), and all four layer-order operations.

## Phase 5 — Properties and Styling — **Done**

Stroke color, background color (with a transparent option), stroke width
(thin/medium/thick), stroke style (solid/dashed/dotted), fill style
(hachure/cross-hatch/solid), opacity, roughness (clean/sketchy), font size,
text alignment, and arrowhead style — all editable via `PropertiesPanel`,
which shows only the controls relevant to the current selection or active
drawing tool (e.g., no fill-style control while the Arrow tool is active).

## Phase 6 — Persistence and File Operations — **Done**

Continuous IndexedDB autosave + restore-on-launch (`persistence/autosave.ts`,
`db.ts`), PNG export (cropped to content, with a background-color option),
SVG export (independent clean-vector serializer), JSON export/import in
Sketchbin's own documented file format (`*.sketchbin.json`), and image
insertion with blob storage in IndexedDB. Import is intentionally scoped to
Sketchbin's own JSON format, not third-party drawing-file formats — reading
arbitrary foreign file formats was judged out of scope (no such format was a
stated requirement, and reverse-engineering one was explicitly off-limits
for the reference product).

## Phase 7 — Advanced Features — **Partial**, prioritized by research + feasibility

| Feature | Status | Note |
|---|---|---|
| Image insertion | Done | File picker → IndexedDB blob → `ImageElement` |
| Improved text editing | Done | Auto-sizing text box, double-click-to-label-a-shape |
| Context menus | Done | Right-click menu with copy/paste/duplicate/layer/group/delete |
| Dark and light themes | Done | Canvas background, UI chrome, and default ink all theme-aware |
| Arrow-to-shape binding | Done (simplified) | Fixed bounding-box-fraction anchor; see `technical-decisions.md` §7 for the explicit simplification vs. edge-sliding/rotation-aware binding |
| Grid | Done | Toggle in the app menu |
| Responsive baseline usability | Done | Toolbar scrolls horizontally rather than overflowing at narrow widths; verified at 375px — see `testing-strategy.md` §4 |
| Smart/snap-to-angle | Done | Shift constrains line/arrow angle and rotation to 15° increments |
| Alignment guides (snap-to-other-elements) | Not started | No "smart guides" while dragging |
| Snap-to-grid | Not started | Grid is visual only; it does not snap element placement |
| Searchable command palette | Not started | All actions are reachable via toolbar/menu/shortcuts, just not through a `Ctrl+K`-style palette |
| Full touch-optimized mobile/tablet layout | Not started | See `testing-strategy.md` §4 — baseline usability only |
| Element locking | Data-model only | `BaseElement.locked` exists and is honored by hit-testing, but no UI control sets it yet |

No item above is presented as finished in the UI while silently not working —
unimplemented Phase 7 items simply have no control for them yet, rather than a
control that does nothing.

## What would come next, in priority order

1. Alignment/snap guides while dragging — the highest-value remaining gap for
   "excellent canvas usability."
2. A Playwright-based end-to-end suite encoding the manual QA scenarios in
   `testing-strategy.md` §2, so regressions are caught in CI rather than by
   hand.
3. Rotation-aware arrow binding and a visual connection "gap," closing the
   documented simplification in `technical-decisions.md` §7.
4. A dedicated mobile layout pass (bottom-sheet properties panel, larger touch
   targets, touch-specific pinch-zoom/pan gestures).
5. A searchable command palette, since the action set is already large enough
   to benefit from one.
