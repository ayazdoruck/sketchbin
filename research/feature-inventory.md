# Excalidraw — Feature Inventory

Tiering: **Core** = essential to the product's basic purpose (any competent whiteboard/diagram tool needs it); **Secondary** = a meaningful quality-of-life or productivity feature, not strictly required for an MVP; **Advanced** = power-user, niche, or upsell-adjacent feature. Status: **Verified** (directly exercised/observed in a capture) vs. **Inferred** (confidently deduced, e.g. from the Help dialog's own documentation or a menu label, but not independently clicked/exercised by us) vs. **Assumed** (plausible but not evidenced beyond general product knowledge).

| Feature | Tier | Status | Notes |
|---|---|---|---|
| Rectangle / Diamond / Ellipse tools | Core | Verified | Drag-to-draw, confirmed defaults (rounded corners, transparent fill, medium stroke) |
| Arrow tool with shape binding | Core | Verified | Binding confirmed via move + rotate re-anchoring test, and persisted `boundElements` reference |
| Line tool | Core | Verified | |
| Freehand draw tool | Core | Verified | Confirmed it stays active after a stroke, unlike shape tools |
| Text tool (standalone) | Core | Verified | Full type/commit round-trip tested |
| Text label bound to a shape (container text) | Secondary | Inferred | Documented in Help dialog ("Edit text / add label: Enter") — not independently exercised |
| Sticky note tool | Secondary | Verified (toolbar presence + default colors) | Distinct default stroke/background pair in app state; interaction not separately drawn/tested |
| Eraser tool | Core | Verified | Confirmed removal + "Hold Alt to revert" hint |
| Selection tool incl. multi-select marquee | Core | Verified | Marquee is contain-only (verified both visually and via persisted `boxSelectionMode:"contain"`) |
| Resize via handles | Core | Verified | |
| Rotate via handle | Core | Verified | Confirmed binding survives rotation |
| Grouping / ungrouping | Secondary | Verified | Confirmed distinct dashed-outline visual for groups |
| Align / distribute | Secondary | Verified (controls present) | Exact snapping math not independently re-validated |
| Z-order controls (send back/forward/front) | Secondary | Inferred | Controls present and labeled; not re-tested with overlapping shapes |
| Duplicate (Ctrl+D / Alt-drag) | Secondary | Inferred | Button/shortcut present; not independently exercised |
| Copy/paste styles (style-only clipboard) | Secondary | Inferred | Present in context menu + shortcut; not exercised |
| Undo / Redo | Core | Verified (presence + enabled/disabled state) | Deep multi-step stack behavior not stress-tested |
| Keyboard shortcuts (full suite) | Core | Verified | Full list extracted verbatim from product's own Help dialog |
| Command Palette (searchable commands) | Secondary | Verified | Rich, categorized, live-searchable command list |
| Pan (space-drag / scroll / Hand tool) | Core | Inferred/partial-verified | Hint text and dedicated tool confirmed present; drag-to-pan gesture itself not independently re-tested this session |
| Zoom (shortcuts + UI readout) | Core | Verified | Ctrl+/Ctrl-/Ctrl+0 all confirmed functionally (100%→130%→100%) |
| Zoom-to-fit / zoom-to-selection | Secondary | Inferred | Documented shortcuts (Shift+1/2/3), not independently re-tested |
| Dark / Light / System theme | Secondary | Verified | Full toggle round-trip confirmed via keyboard shortcut and menu |
| Canvas background color presets | Secondary | Verified (presence) | Swatch row confirmed in main menu; not independently applied/screenshotted post-change |
| Grid toggle | Secondary | Inferred | Present in empty-canvas context menu, with shortcut; not independently toggled on/off with before/after screenshot |
| Snap to objects / snap to midpoints | Secondary | Verified (presence + default-on state) | Checkmarks confirmed in context menu; underlying snapping math not independently measured |
| Minimap | Secondary | Inferred | Toggle present (bottom-left icon + menu item); not opened |
| Zen mode | Advanced | Inferred | Shortcut + menu entry present; not exercised |
| View mode (read-only presentation mode) | Advanced | Inferred | Shortcut + menu entry present; not exercised |
| Export dialog (PNG/SVG/clipboard, scale, dark-mode export, embed scene) | Core | Verified | Full dialog content directly observed |
| Copy-to-clipboard shortcuts (PNG/SVG/text) outside the export dialog | Secondary | Verified (presence in context menu) | |
| Open scene from file | Core | Inferred | Menu item + shortcut present; not exercised (would require a real file) |
| Save to disk / "Save to…" | Core | Inferred | Menu item present; not exercised |
| Local auto-persistence (browser storage) | Core | Verified | Directly confirmed via localStorage key inspection and schema dump |
| Live collaboration (P2P, end-to-end-encrypted per product's own claim) | Advanced | Verified (dialog only) | Did not start a real session |
| Shareable read-only link export | Advanced | Verified (dialog only) | Did not generate a real link |
| Library panel (reusable element library, browsable public repository) | Advanced | Verified (empty-state UI) | Did not install/browse an actual library |
| Frame tool | Advanced | Inferred | Appears in Command Palette / shortcuts (F); not drawn/tested |
| Laser pointer | Advanced | Inferred | Shortcut (K) documented; presentation/pointer-trail feature, not tested |
| Bucket fill | Advanced | Inferred | Shortcut (B) documented; not tested |
| Lasso selection | Advanced | Inferred | Listed in Command Palette only; not tested |
| Web Embed | Advanced | Inferred | Listed in Command Palette only; not tested |
| "Draw to shape" (sketch-to-geometric-shape conversion) | Advanced | Inferred | Listed in Command Palette only (Shift+X); not tested |
| "Text to diagram…" / "Mermaid to Excalidraw…" (AI-assisted or syntax-driven diagram generation) | Advanced | Inferred | Listed in Command Palette only; likely gated behind sign-in/Excalidraw+, not confirmed |
| Image insertion | Core | Inferred | Toolbar slot + shortcut (9) present; not tested (would require a real file upload, deliberately out of scope for this black-box pass) |
| Image cropping | Advanced | Inferred | Shortcuts documented (double-click/Enter to crop, Enter/Esc to finish); not tested, depends on image insertion |
| Flowchart auto-generation from a shape (Ctrl+Arrow) | Advanced | Inferred | Documented shortcut; not tested |
| Find on canvas | Secondary | Inferred | Menu item + shortcut (Ctrl+F) present; not exercised |
| PWA installability ("Install Excalidraw locally") | Secondary | Verified (menu entry only) | Confirms the app is a registered PWA (also corroborated by an active `sw.js` service-worker target observed in the browser's target list) |
| Responsive/mobile layout (toolbar relocates to bottom) | Secondary | Verified | Confirmed via device-metrics emulation + screenshot |
| Sign up / account | Secondary | Verified (presence only) | No feature we tested required it; contents of an account are unknown/unverified |
| Excalidraw+ upsell | N/A (business) | Verified (presence only) | Persistent promotional pill; product contents unknown |

## Summary counts

- **Core, Verified**: 13
- **Secondary, Verified (meaningfully exercised)**: 10
- **Advanced / Secondary, presence-only or Inferred from docs/menus**: ~18

This split is itself a useful planning signal for Sketchbin: the *verified Core* row is the credible MVP surface; the long Inferred/Advanced tail is where Sketchbin can deliberately choose to differentiate, simplify, or skip rather than copy wholesale.
