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
| UI redesign where needed | Not started | |
| Global animation system | Not started | |
| Window/modal transitions | Not started | |
| Dashboard | Not started | Requires accounts (Priority 3) to be meaningful — a dashboard with no multi-drawing backing store is a shell |
| Responsive layouts | Partial | Baseline mobile-usability fix from the prior session (toolbar scroll) remains; no dedicated mobile interaction redesign yet |
| Theme system | Done (baseline) | Light/dark/system exists from the prior session; appearance *settings panel*, interface density, and reduced-motion toggle are not started |

## Priority 3 — Accounts and Cloud

| Item | Status | Note |
|---|---|---|
| Backend/database architecture decision | Not started | Requires explaining the proposed approach in Turkish first, per the mission's own rule, before implementing |
| Authentication (registration/login/logout/reset/etc.) | Not started | |
| User profiles | Not started | |
| Database architecture | Not started | |
| Cloud drawing storage | Not started | Currently: IndexedDB only, browser-local, single device |
| Autosave (cloud) | Not started | Currently: local autosave only (`persistence/autosave.ts`) |
| Offline-first sync | Not started | |
| Cross-device access | Not started | |

## Priority 4 — Drawing Features

| Item | Status | Note |
|---|---|---|
| Expanded shape toolkit (rounded rect, circle, triangle, polygon, star, double arrow, sticky note, frame) | Partial | Rectangle (incl. rounded), ellipse, diamond, line, arrow, freehand, text, image done; circle/triangle/polygon/star/double-arrow/sticky-note/frame not started |
| Lock/unlock | Partial | Data model field (`locked`) exists and is honored by hit-testing; no UI control yet |
| Cut | Not started | Copy/paste/duplicate exist; cut (copy + delete in one action) does not |
| Alignment guides / snapping | Not started | Angle-snap (Shift, 15°) exists; snap-to-other-elements and snap-to-grid do not |
| Rulers / coordinate readout | Not started | |
| Canvas background customization | Not started | Canvas background currently follows the light/dark theme only |
| Templates | Not started | |
| Reusable element library | Not started | |
| Command palette | Not started | |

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
