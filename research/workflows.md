# Excalidraw — Key Workflows

## 1. Creating a new drawing

**Verified**: visiting `https://excalidraw.com/` with no prior browser storage drops the user directly into an empty, ready-to-draw canvas — there is no "create new document" step, no project list, no file picker. The "document" concept is implicit: one scene lives in the browser's local storage at a time (see `technical-observations.md`). The main menu's "Reset the canvas" item and the shortcut Ctrl+Delete ("Reset the canvas") are how you clear the current scene to start a new one in place.

**Verified** (empty-canvas context menu and main menu): "Open" (Ctrl+O) exists for loading a scene **file** from disk, and "Save to…" / "Export image…" exist for writing one out — this is a load/save-file model layered on top of the auto-persisted local scene, not a multi-document workspace.

## 2. Adding and editing shapes

**Verified** end-to-end flow: pick a tool (click or shortcut) → drag on canvas → shape appears with sensible defaults (black stroke, transparent fill, rounded corners, medium stroke weight, "Artist" sloppiness) → tool reverts to Selection → properties panel appears for the just-drawn (still-selected) shape, allowing immediate restyling (stroke/background color, stroke width/style, sloppiness, corner style, opacity, z-order, duplicate/delete).

Editing an existing shape: select it (click its outline) → properties panel reappears pre-filled with its current style → any panel control change applies live to the selection. Resize via corner/edge handles; rotate via the floating rotation handle; both verified to keep any bound arrows correctly anchored (see `drawing-engine-analysis.md`).

## 3. Adding text

Two paths, both present in the toolbar/shortcuts:
1. **Standalone text** — Text tool (T), click an empty spot, type, Escape/click-away commits. Verified full round-trip (typed "Hello Sketchbin research", confirmed it rendered in the hand-drawn display font with its own Font family/size/align controls in the properties panel).
2. **Labels on shapes** — the Help dialog documents "Edit text / add label: Enter" while a shape is selected, implying double-click or Enter on a selected shape opens an inline text label bound to that shape (container text). We did not independently exercise this second path in a verified session; it is **documented but not independently re-tested** by us this round.

## 4. Connecting shapes with arrows (binding)

**Verified**, full workflow and confirmation steps documented in detail in `drawing-engine-analysis.md` §3: draw an arrow with its endpoints near (not necessarily exactly on) two different shapes' boundaries → the arrow visually and *persistently* binds to both (confirmed by moving one shape and observing the arrow's end re-anchor, and by inspecting the shape's own serialized `boundElements` reference). Binding can reportedly be suppressed by holding Ctrl while drawing (per the Help dialog's "Prevent arrow binding: Ctrl") and globally toggled off via the empty-canvas context menu's "Arrow binding" checkbox item — neither of those two specific override paths was independently re-tested by us; the binding behavior itself (default, Ctrl-less case) **was** directly tested and confirmed.

## 5. Multi-select, grouping, and alignment

**Verified** flow: drag a marquee or Shift-click to build a multi-selection (marquee only grabs fully-enclosed elements — see `drawing-engine-analysis.md` §2) → properties panel shows the union of applicable style controls plus Align/Distribute controls → Ctrl+G groups the selection into one dashed-outline unit → Ctrl+Shift+G (or the panel's "Ungroup selection" button, or right-click → Ungroup selection) splits it back into independently-selectable, independently-outlined members. Dragging a group's resize handle scales every member proportionally together (verified, see `drawing-engine-analysis.md` §4).

## 6. Export

**Verified** dialog contents (`Export image…`, Ctrl+Shift+E, from the main menu or Command Palette): a live preview of the exact export framing over a transparency checkerboard, with the computed pixel dimensions printed underneath; toggles for **Background** (include/exclude the canvas background color), **Dark mode** (render the export in the dark palette regardless of current editor theme), and **Embed scene** (bundles the editable scene data into the exported file so it can be re-opened/edited later — info tooltip present, content of tooltip not read); a **Scale** stepper (1×/2×/3×) with a "your display" hint (likely relates to matching the viewer's physical pixel density); and three terminal actions — **PNG** download, **SVG** download, **Copy to clipboard**. We did not click any of the three (would trigger a real file download/clipboard write) — dialog **content and options** are fully verified by direct observation, the resulting files were not inspected.

Separately, both context menus (shape-selected and empty-canvas) also expose direct "Copy to clipboard as PNG/SVG" shortcuts (Shift+Alt+C for PNG) without opening the full dialog — a faster path for simple raster/vector copy.

## 7. Save / reopen (persistence) behavior

**Verified directly**: the scene is **not** manually "saved" by the user in the ordinary course of drawing — it is continuously auto-persisted to the browser's own `localStorage` under dedicated keys (`excalidraw` for the element array, `excalidraw-state` for app/tool/view state, `excalidraw-theme` for theme preference — full key list and sample payloads in `technical-observations.md`). The onboarding empty-state copy explicitly warns the user about this: *"Your drawings are saved in your browser's storage. Browser storage can be cleared unexpectedly. Save your work to a file regularly to avoid losing it."* This is a very deliberate, explicit UX acknowledgment of a local-storage-only default persistence model, nudging users toward the explicit Open/Save-to-disk flow for anything they don't want to risk losing.

**Verified concept of a named "scene"**: the persisted app-state JSON includes a `"name"` field auto-populated as `"Untitled-<YYYY>-<MM>-<DD>-<HHMM>"` (we observed `"Untitled-2026-12-16-2353"`), confirming the product has an internal single-scene-with-a-name concept even though there's no visible "file name" UI chrome in the main canvas view (the name likely only surfaces at export/save-to-disk time — not independently confirmed where else it's shown).

**Did not verify**: we did not actually close and relaunch the browser process to confirm the scene literally survives a full browser restart (only that it's written to `localStorage`, which by its nature in any standards-compliant browser does survive page reloads/restarts absent explicit clearing) — this is a reasonable, near-certain **inference** from the storage mechanism used, not a literal browser-restart test performed in this session.

## 8. Live collaboration / sharing

**Verified dialog, not exercised further**: "Live collaboration…" opens a dedicated modal offering **Start session** (framed explicitly around end-to-end encryption and a "not even our server can see what you draw" privacy claim — **this is the product's own marketing claim, presented here as an observed UI string, not independently verified/audited by us**) and, separately, **Export to Link** for a read-only shareable snapshot. We deliberately did not start a real collaboration session or generate a real shareable link, to avoid creating external/shared state as part of a UX research pass — so the **pre-session dialog** is fully verified, the **in-session collaboration experience itself** (cursors, presence, conflict resolution) is entirely unverified and out of scope for this report.

## 9. Keyboard-shortcut discovery workflow

**Verified**: three independent, overlapping discovery surfaces exist — the `?` **Help dialog** (static, categorized reference, see `interaction-analysis.md` for full verbatim contents), the **Command Palette** (Ctrl+/, live-searchable, also surfaces shortcuts inline next to each matched command and additionally reveals a few items not in the static Help dialog, e.g. "Draw to shape", "Mermaid to Excalidraw…"), and inline **toolbar tooltips/labels** (small letter badges directly on each toolbar icon, e.g. "V", "R", "D"). This three-tier redundancy (always-visible badges → searchable palette → full categorized reference) is a notable, deliberate discoverability pattern.
