# Sketchbin — Feature Inventory (Master Product Enhancement Mission)

This is the master, continuously-updated status checklist for the full
enhancement mission (drawing engine stabilization → UI/animation →
accounts/cloud → advanced editing → collaboration → final quality). It is
organized to match the mission brief's own section numbers so status can be
cross-referenced directly against the request.

Status legend: **Done**, **Partial**, **Not started**. A status here reflects
what has actually been implemented and verified (tests run, behavior checked
in the browser) — never what is merely planned.

For the pre-mission feature set (the original drawing app before this
enhancement mission began), see `implementation-plan.md`, which remains
accurate for Phases 1–7 of that earlier work. This file tracks the enhancement
mission specifically, starting from Priority 1.

## Priority 1 — Stabilization

| Item | Status | Note |
|---|---|---|
| Full codebase audit | Done | See `progress.md` Priority 1 entry |
| Rectangle tool bug | Done | Zoom-unaware handle hit-testing found and fixed (not the rectangle's core drag geometry, which was already correct — see below) |
| Drawing engine defects (other shapes) | Done | Diamond/ellipse/line/arrow share the fixed code path; verified independently, not assumed |
| Persistence reliability | Done | Unchanged from the prior session; re-verified as part of this audit |
| Undo/redo | Done | Verified correct before and after the handle fix |
| Regression tests | Done | `toolController.test.ts`, 15 new tests |

## Priority 2 — Product Experience

| Item | Status | Note |
|---|---|---|
| UI redesign where needed | Not started | No redesign was judged necessary yet beyond the animation pass below; revisit once the dashboard (Priority 3) exists |
| Global animation system | Done | Duration/easing tokens, reduced-motion (OS + explicit toggle), the `usePresence` open/close pattern — see `docs/animation-system.md` |
| Window/modal transitions | Done | Both dialogs (shortcuts, clear-confirm), the context menu, and the app-menu dropdown all animate open and closed |
| Dashboard | Not started | Requires accounts (Priority 3) to be meaningful — a dashboard with no multi-drawing backing store is a shell |
| Drawing-interface animations | Done (baseline) | Properties-panel slide-in/out, toast in/out, toolbar/panel press+hover feedback, floating-island mount animation, save-status indicator with Saving/Saved/Failed transitions |
| Responsive layouts | Partial | Baseline mobile-usability fix from the prior session (toolbar scroll) remains; no dedicated mobile interaction redesign yet |
| Theme system | Done | Light/dark/system from the prior session; reduced-motion toggle (system/reduced/full) and localStorage persistence for both now added. Interface density and a full appearance *settings panel* are not started |
| Local save-status indicator | Done | Saving/Saved/Failed with transitions, deliberately shaped to extend into Priority 3's cloud-sync status later |

## Priority 3 — Accounts and Cloud

| Item | Status | Note |
|---|---|---|
| Backend/database architecture decision | Done | Supabase, chosen and provisioned by the user (project `sketchbin`, `eu-central-1`); schema verified directly against the live project before any client code was written — see `database-schema.md` |
| Authentication (registration/login/logout/reset) | Done | Email/password via Supabase Auth, opt-in (StatusBar menu / command palette "Sign in"), never gates the canvas — see `authentication.md`. Password reset request verified against the real project; the full click-through needs the Supabase dashboard's redirect URL configured first (user-side task, not code) |
| User profiles | Done | Editable display name + avatar URL (plain link, not an upload) via a "Profile" dialog — see `authentication.md` §7 |
| Database architecture | Done | See `database-schema.md` — `profiles` + `drawings` (RLS-scoped, optimistic-concurrency `version` column) + a private `drawing-files` storage bucket |
| Cloud drawing storage | Done | See `cloud-sync.md` §1 — each device tracks one "current" drawing at a time, repointable via the dashboard below; many drawings per account are now fully supported |
| Autosave (cloud) | Done | Debounced push layered on the existing local autosave subscription, verified via live SQL inspection to increment `version` by exactly 1 per real edit — see `cloud-sync.md` §2–3 |
| Offline-first sync | Partial | Version-gated optimistic concurrency + a conflict dialog for genuine divergence (see `cloud-sync.md` §4–5); no offline write queue — a push attempted with no network simply fails and reports `cloudSyncStatus: 'error'`, retried on the next debounced change rather than automatically retried in the background |
| Cross-device access | Done | Verified live: sign in on a cleared ("fresh device") local state correctly pulls the cloud drawing down — see `cloud-sync.md` §6 |
| Google/OAuth sign-in | Not started | Needs separate OAuth credentials the user hasn't provided |
| Cloud image storage | Done | Image blobs upload to the `drawing-files` bucket on push and download-and-cache locally on pull, verified against real storage objects and a genuine fresh-device simulation — see `cloud-sync.md` §7 |
| Multi-drawing dashboard | Done | "My Drawings" — list/create/open/rename/(soft)delete, reachable from the app menu and command palette when signed in — see `cloud-sync.md` §8 |

## Priority 4 — Drawing Features

| Item | Status | Note |
|---|---|---|
| Rectangle (incl. rounded corners) | Done | `roundness` property; a sharp rectangle is just `roundness: 0` |
| Circle | Done (via Ellipse) | Shift+Ellipse constrains to equal width/height — no separate tool, see `technical-decisions.md`-style reasoning in `progress.md` Priority 4 |
| Triangle | Done | New element type; shares rendering/hit-test geometry with Diamond/Star |
| Star | Done | Fixed classic 5-point star; point count/inner-radius ratio are constants, not configurable — see `technical-decisions.md` §12 |
| Polygon (arbitrary N-sided) | Done | New `polygon` element type, 3-12 sides (default 6, hexagon), adjustable per-selection via a "Sides" slider in the properties panel; shares the vertex-list render/hit-test pattern used by Triangle/Star — see `progress.md` Priority 4 entry |
| Double arrow | Done (via general controls) | "Arrowhead start" + "Arrowhead end" controls, not a dedicated tool — see `technical-decisions.md` §11 (also fixed a dead-control bug in the process) |
| Sticky note | Done | A preset-styled `RectangleElement`, not a new type — see `data-model.md` §2 |
| Frame | Done (core) | Grouping container with a name label, drawn behind its members; moving the frame moves members with it; deleting a frame un-parents rather than deletes them. Dynamic re-parenting (dragging a member in/out of an existing frame later), nested frames, and clipping are explicitly not built — see `progress.md` Priority 4 entry |
| Lock/unlock | Done | Properties panel + right-click menu; locked elements are skipped by click/marquee/select-all but still right-clickable (to unlock); Delete (button and keyboard) skips locked elements |
| Cut | Done | Ctrl+X and right-click menu; copies then deletes (skipping locked elements) |
| Alignment guides / snapping | Done (move only) | Smart guides while dragging a selection — snaps to other elements' edges/centers (9-point candidate set per element), draws dashed guide lines, always on, no setting to disable. Angle-snap (Shift, 15°) already existed. Resize-time snapping and snap-to-grid are not built — see `progress.md` Priority 4 entry |
| Rulers | Done | Horizontal/vertical tick-marked bars, genuinely reserved screen space (not overlaid on the canvas, so they never steal pointer events) via a CSS grid layout; toggled from the app menu/command palette like the grid — see `progress.md` Priority 4 entry |
| Coordinate readout | Done | Live cursor scene-position pill, bottom-right of the canvas |
| Canvas background customization | Done | Preset swatches + custom color picker in the app menu; persisted/exported with the drawing; PNG/SVG export honor it (and a genuine pre-existing PNG-transparency bug was found and fixed in the process — see `technical-decisions.md` §13) |
| Templates | Done | 3 starters (Flowchart, Mind map, Kanban board), inserted additively (never replaces the canvas) and centered on whatever's currently visible — see `progress.md` Priority 4 entry |
| Reusable element library | Done | Save any selection as a named, reusable item (IndexedDB-persisted, independent of the current drawing); insert additively, centered on the viewport, with fresh ids. Arrow bindings/text-container links are not remapped on reuse — see `progress.md` Priority 4 entry |
| Command palette | Done | `Ctrl+K`, fuzzy-filtered across Tool/Edit/View/File/Help categories, selection-aware (Copy/Cut/Duplicate/Delete/Lock/Group/layering only appear when applicable, mirroring the right-click menu), local keyboard navigation — see `progress.md` Priority 4 entry |

## Priority 5 — Collaboration

| Item | Status | Note |
|---|---|---|
| Sharing (links, permissions) | Not started | Depends on Priority 3 |
| Comments | Not started | |
| Version history | Not started | |
| Real-time collaboration | Not started | Architectural evaluation only, once Priority 3 exists |

## Priority 6 — Final Quality

| Item | Status | Note |
|---|---| ---|
| Performance pass | Partial | 300-element sanity check done this session (no errors/artifacts); no rigorous benchmarking yet |
| Security audit | Not started | Nothing to audit yet beyond the client-only app's existing surface |
| Accessibility pass | Partial | Semantic roles/labels exist on toolbar and controls from the prior session; no dedicated audit yet |
| Automated testing | Partial | 43 unit tests; no end-to-end suite |
| Documentation | In progress | This file plus `progress.md` are updated continuously; `database-schema.md`, `authentication.md`, `cloud-sync.md`, `animation-system.md`, and `security.md` will be created honestly once their respective systems actually exist, not before |
| Production readiness | Partial | Deployed (Vercel + GitHub, see prior session); no accounts/cloud yet |
