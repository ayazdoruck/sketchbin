# Excalidraw — Interface Analysis

All measurements are **Verified** via `getBoundingClientRect()` / `getComputedStyle()` queries over CDP on a 1440×813 desktop viewport at 100% zoom, cross-checked against screenshots, unless marked Inferred/Assumed.

## 1. Main toolbar (top-center)

A single floating rounded panel ("Island"), horizontally centered, containing (left to right), each a 36×36px button on a 4px grid gap inside an 8px-radius white Island:

| Order | Tool / control | `data-testid` | Shortcut |
|---|---|---|---|
| 1 | Lock ("keep tool active after drawing") | `toolbar-lock` | Q |
| 2 | Hand (pan) | `toolbar-hand` | H |
| 3 | Selection | `toolbar-selection` | V or 1 |
| 4 | Rectangle | `toolbar-rectangle` | R or 2 |
| 5 | Diamond | `toolbar-diamond` | D or 3 |
| 6 | Ellipse | `toolbar-ellipse` | O or 4 |
| 7 | Arrow | `toolbar-arrow` | A or 5 |
| 8 | Line | `toolbar-line` | L or 6 |
| 9 | Draw (freehand) | `toolbar-freedraw` | P or 7 |
| 10 | Text | `toolbar-text` | T or 8 |
| 11 | Sticky note | `toolbar-stickynote` | N |
| 12 | Eraser | `toolbar-eraser` | E or 0 |
| 13 | More tools (overflow dropdown) | `dropdown-menu-button` | — |

**Verified**: the active tool button gets a light-lavender background highlight (`rgb(241, 240, 255)` / `#F1F0FF`) on an 8px-radius inner square — confirmed via computed style on the active tool's child element.

**Verified** (via Command Palette listing, not visible directly in the default toolbar): additional tools exist and are reachable via shortcut/overflow/command palette even though not all have a permanent toolbar slot: Frame tool (F), Laser pointer (K), Bucket fill (B), Lasso selection, Web Embed, "Draw to shape" (Shift+X), Insert image (9). These likely live under the "More tools" (`dropdown-menu-button`) overflow on desktop — not individually screenshotted, so their exact overflow-menu layout is **Inferred**, not verified pixel-by-pixel.

Toolbar Island computed style: `background-color: rgb(255,255,255)`, `border-radius: 8px`, `padding: 4px`, `box-shadow: rgba(0,0,0,.17) 0 0 1px, rgba(0,0,0,.08) 0 0 3px, rgba(0,0,0,.05) 0 7px 14px` (layered soft elevation).

## 2. Main menu (hamburger, top-left)

36×36 button at (16,16). Opens a left-aligned dropdown panel. **Verified contents** (captured via screenshot + full DOM text extraction):

- Open (Ctrl+O)
- Save to…
- Export image… (Ctrl+Shift+E)
- Live collaboration…
- **Command palette** (Ctrl+/) — highlighted entry
- Find on canvas (Ctrl+F)
- Help (?)
- Reset the canvas
- — divider —
- Excalidraw+ (external upsell link)
- GitHub
- Follow us
- Discord chat
- Sign up (styled as a call-to-action link, distinct color)
- — divider —
- Preferences (submenu, chevron indicating nested panel — not explored further)
- **Theme** row: three icon buttons — Light (sun), Dark (moon), System (monitor) — functions as a 3-way toggle, not a single on/off switch
- **Language** dropdown (shows "English")
- **Canvas background** row: 5 preset color swatches + 1 custom-color swatch

## 3. Top-right cluster

Three controls, left to right:
1. "Try Excalidraw+ / 14-day free trial" promotional pill (gift icon).
2. **Share** button (solid purple, `#6965DB` background, white text, 8px radius) — opens the Live Collaboration / Shareable Link dialog.
3. A square icon button that toggles the right-hand **side panel** (library / search / comments — see below).

## 4. Right side panel (library/search/comments)

Opened via the top-right panel-toggle icon. **Verified**: a tabbed sidebar with 4 icon tabs at its top (search, library [book icon, default active], comment/chat, and one more icon), a pin button and a close (×) button. Default "Library" tab empty state: *"No items added yet…"* with instructions ("Select an item on canvas to add it here, or install a library from the public repository, below.") and a **Browse libraries** button (purple, links to a public library repository).

## 5. Left properties panel

**Appears only when**: a drawing tool is active, or ≥1 element is selected. It is a separate Island, vertically laid out, left-aligned, that **scrolls internally** when its content exceeds the viewport height (confirmed: scrolling behavior and off-screen buttons had to be located with `scrollIntoView` during testing).

Section order (union of all sections observed across single-element and multi-element/multi-type selections — not every section is shown for every element type):

1. **Stroke** — 5 preset swatches + 1 "current/custom" swatch + opens a full color picker (not deeply explored)
2. **Background** — 5 preset swatches (first is "transparent", checkerboard icon) + custom
3. **Stroke width** — Thin / Medium / Bold (3 icon buttons, line-weight glyphs)
4. **Stroke style** — Solid / Dashed / Dotted
5. **Sloppiness** — Architect / Artist / Cartoonist (hand-drawn jitter amount)
6. **Edges** — Sharp / Round (corner style)
7. **Arrow type** *(arrows only)* — Sharp / Curved / Elbow
8. **Arrowheads** *(arrows only)* — start/end arrowhead pickers
9. **Font family** *(text only)* — Hand-drawn / Normal / Code icons + "Show font picker"
10. **Font size** *(text only)* — S / M / L / XL
11. **Text align** *(text only)* — Left / Center / Right
12. **Pressure** *(freedraw only)* — two stroke-taper presets
13. **Opacity** — single slider, 0–100, with numeric labels at both ends
14. **Layers** — Send to back / Send backward / Bring forward / Bring to front (4 icon buttons)
15. **Align** *(multi-selection only)* — Align left/Center h/Align right/Distribute h, then Align top/Center v/Align bottom/Distribute v (8 icons, 2 rows)
16. **Actions** — Duplicate / Delete / Copy-link-to-object (single selection) or Duplicate/Delete/Group/Ungroup (multi-selection)

**Verified**: for a multi-type, multi-element selection (e.g., rectangle + arrow + diamond + text), the panel shows the **union** of all applicable sections for the selected types, scrollable.

## 6. Context menus (right-click)

Three distinct variants captured in full:

**On a selected shape/group** — Cut, Copy, Paste, Wrap selection in frame, Copy to clipboard as PNG/SVG/text, Copy styles (Ctrl+Alt+C) / Paste styles (Ctrl+Alt+V), Wrap text in a container, Ungroup selection, Add to library, Arrange (submenu), Copy link to object, Duplicate, Lock, **Delete** (styled in red).

**On empty canvas** — Paste, Copy to clipboard as PNG/SVG, Select all, Toggle grid, Snap to objects, Arrow binding (checkmark = currently on), Snap to midpoints (checkmark = currently on), Zen mode, View mode, Minimap, Canvas & Shape properties.

Both menus are plain, left-aligned, white rounded cards with icon + label + right-aligned shortcut hint, no nested fly-outs except "Arrange" (chevron, unexplored).

## 7. Dialogs

### 7.1 Export image dialog
Centered modal, two-column layout: left = live checkerboard-background preview of the scene with exact pixel dimensions printed below it (e.g. "920 × 703 px"); right = "Export image" heading plus toggles for **Background**, **Dark mode**, **Embed scene** (with a "?" info tooltip), a **Scale** selector (1×/2×/3×, with a "your display" tooltip), and three action buttons: **PNG**, **SVG**, **Copy to clipboard**.

### 7.2 Help / Keyboard shortcuts dialog
Triggered by `?` key or menu "Help". Header row of 4 external links (Documentation, Read our blog, Found an issue? Submit, YouTube), then a two-column "Keyboard shortcuts" reference (**Tools** column, **Editor** column), each row = label + one-or-more key-cap chips. Full shortcut inventory captured verbatim in `interaction-analysis.md`.

### 7.3 Command Palette
Triggered by Ctrl+/ or Ctrl+Shift+P. A search-first modal: text input at top ("Search menus, commands, and discover hidden gems"), footer hint row (↑↓ Select, ↵ Confirm, Esc Close), then grouped, scrollable command list under headings **App**, **Export**, **Editor**, **Tools**, **Links**. Each row shows icon + label + right-aligned shortcut chips where applicable. This is the single richest inventory of the whole feature set (see `feature-inventory.md`).

### 7.4 Share / Live collaboration dialog
Centered modal, two stacked sections separated by an "Or" divider: **"Live collaboration"** (headline, descriptive copy about end-to-end encryption/privacy, "Start session" primary button with a play-icon), and **"Shareable link"** ("Export as a read-only link.", "Export to Link" button). We did not click "Start session" (would create a live P2P room) or "Export to Link" (would generate a persisted/shareable artifact) to avoid creating external state — dialog **content** is fully verified, the resulting session/link flow is not.

## 8. Canvas

Infinite pannable/zoomable 2-D surface. Default background `#FFFFFF` (light theme) with a light top hint strip ("To move canvas, hold Scroll wheel or Space while dragging, or use the hand tool") shown whenever the selection tool is active and nothing is selected. Grid is off by default (toggleable, Ctrl+'). Minimap is off by default (toggleable).

## 9. Selection indicators

- Single element: solid blue/purple (`~#6965DB`-family) bounding box with 8 small square resize handles at corners/edge-midpoints, plus one circular rotation handle floating above the top edge, connected by a short stem line.
- Multi-select (not grouped): each element gets its own thin solid outline **and** an outer dashed bounding box around the whole selection.
- Grouped selection: a single **dashed** bounding box around the whole group with no per-element outlines inside — a clear, deliberate visual distinction from "plain multi-select," confirmed side-by-side in captured screenshots.
