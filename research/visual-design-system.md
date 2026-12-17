# Excalidraw — Visual Design System

All values below are **Verified** via `window.getComputedStyle()` queried directly over CDP on live DOM elements (not estimated from screenshots) unless explicitly marked Inferred/Assumed. These describe the **application chrome** (UI), which is deliberately distinct from the **canvas content style** (the hand-drawn sketch renderer) — both are covered.

## 1. Color palette

### UI chrome
| Token (our label) | Value | Where observed |
|---|---|---|
| Primary / accent | `rgb(105, 101, 219)` = `#6965DB` | Share button background; also appears as the `--primary` CSS variable on the (separate, marketing) excalidraw.com 404 page, suggesting it's the stable brand color, not a one-off |
| Active-tool highlight | `rgb(241, 240, 255)` = `#F1F0FF` | Background of the currently-active toolbar button's inner square |
| Panel/Island background | `rgb(255, 255, 255)` | Toolbar and side-panel "Island" containers (light theme) |
| Panel text (near-black) | `rgb(27, 27, 31)` = `#1B1B1F` | Toolbar button default text/icon color |
| Canvas default background | `#FFFFFF` | `viewBackgroundColor` in persisted app state |

### Canvas content default palette (shape stroke/background swatches)
Stroke swatches (5 presets): `#1e1e1e` (near-black, default), `#e03131` (red), `#2f9e44` (green), `#1971c2` (blue), `#f08c00` (orange).

Background swatches (5 presets): `transparent` (default, checkerboard icon), `#ffc9c9` (pale red/pink), `#b2f2bb` (pale green), `#a5d8ff` (pale blue), `#ffec99` (pale yellow).

Sticky-note defaults (from persisted app state): stroke `#1e1e1e`, background `#ffdf6b` (a more saturated yellow than the generic background swatch — a distinct, purpose-specific default).

Canvas background picker (main menu "Canvas background" row): white (default) + 4 more presets (light neutral tones, not individually color-picked) + a custom-color swatch.

### Dark theme
**Verified behavior, not exact token values**: switching to dark theme (Alt+Shift+D or main-menu Theme toggle) inverts the canvas backdrop to near-black and *visually* re-renders existing black-stroke shapes in white/light strokes while the *underlying stored* `strokeColor` values are unchanged — i.e., dark mode is applied as a rendering-time transform/inversion for pure black-ish colors rather than by rewriting element data. This is an **Inference** from the observed before/after screenshots (stored JSON was not re-diffed after the theme toggle to triple-confirm `strokeColor` stayed literally `#1e1e1e`); strongly suggested but not 100% pixel-proven by us.

## 2. Typography

- **UI chrome font stack** (verified via `getComputedStyle` on the `.excalidraw` root): `Assistant, system-ui, BlinkMacSystemFont, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`. "Assistant" is a Google Font (humanist sans-serif) — the primary custom typeface choice for all menus, panels, dialogs, and labels.
- Base UI font size: `16px`.
- Dialog heading (`<h2>`, e.g. "Export image"): `24px`, weight `700`.
- **Canvas content font** (on-canvas text/logo): a hand-drawn, marker-style display face — visually consistent with the publicly-known "Virgil"/"Excalifont" family Excalidraw is known to ship, used for the wordmark and as the default "Hand-drawn" font option in the text properties panel. **Not independently confirmed by computed style** because on-canvas glyphs are drawn to a `<canvas>` bitmap, not rendered as inspectable DOM text (only the temporary text-editing `<textarea>` overlay is DOM, and we did not specifically computed-style-query that transient element) — flagged as **Inferred from visual appearance**, not measured.
- Text tool font-size presets: S / M / L / XL (Small/Medium/Large/Very large), confirmed via properties-panel button labels/aria-labels.

## 3. Spacing, radius, elevation

- **Border radius**: a consistent `8px` observed across the toolbar Island, the Share button, the active-tool highlight square, and context-menu/dialog cards — a single repeated radius token, not multiple competing radii.
- **Toolbar Island padding**: `4px` around a row of 36×36px buttons spaced with a 4px gap (40px center-to-center).
- **Elevation / shadow** (Island box-shadow, verified via computed style): a 3-layer soft shadow —
  `rgba(0,0,0,.17) 0 0 1px 0`, `rgba(0,0,0,.08) 0 0 3px 0`, `rgba(0,0,0,.05) 0 7px 14px 0` — i.e. a crisp 1px definition edge, a tight ambient blur, and a soft, longer-throw drop shadow stacked together, which reads as a gentle "floating card" look rather than a hard material shadow.

## 4. Iconography

**Verified from screenshots**: a consistent single-weight line-icon set (not filled/solid icons) throughout toolbar, panels, menus, and dialogs — simple geometric glyphs for tools (empty rectangle/diamond/circle outlines, a diagonal line/arrow, an "A" for text, a pencil for freehand draw, an eraser-wedge shape). Icon style is clean and modern/neutral, contrasting deliberately with the hand-drawn/sketchy aesthetic used for canvas content itself — i.e., **the product keeps two visually distinct registers**: precise, minimal icons for control chrome vs. intentionally wobbly/hand-drawn rendering for the user's actual drawing content. This is an important design decision worth deliberately deciding on, one way or the other, for Sketchbin rather than defaulting into it.

## 5. Canvas content rendering style

**Verified, observable from every shape screenshot**: shapes are rendered with a hand-drawn "sketchy" look — slightly irregular/wobbly outlines rather than mathematically perfect geometry, consistent with the "Sloppiness" property (Architect/Artist/Cartoonist presets, "Artist" = medium, used as the default). Corners default to rounded ("Edges: Round"). Stroke width default is "Medium" (2px, confirmed in persisted element JSON: `"strokeWidth": 2`). This sketchy-but-controllable rendering (adjustable per-element via the Sloppiness control, not a fixed global style) is one of Excalidraw's signature, most recognizable visual traits.

## 6. Selection / handle visuals

- Selection bounding box and resize handles: small hollow squares (visually ~8px) at the 4 corners + 4 edge midpoints, stroked in the same purple/blue accent family as the primary brand color.
- Rotation handle: a small hollow circle, offset above the top-center edge, connected to the bounding box by a thin straight stem line.
- Group vs. plain multi-select: **dashed** outline for a true group, vs. solid per-element outlines **plus** an outer dashed selection box for an ungrouped multi-selection — a deliberate, verified visual distinction (see `interface-analysis.md` §9 and `drawing-engine-analysis.md` §4).

## 7. Dimensions reference (desktop, 1440×813 viewport, 100% zoom)

| Element | Position (x, y) | Size |
|---|---|---|
| Main menu button | 16, 16 | 36×36 |
| Toolbar lock button | 453, 20 | 36×36 |
| Toolbar hand button | 502, 20 | 36×36 |
| Toolbar selection button | 542, 20 | 36×36 |
| Toolbar rectangle button | 582, 20 | 36×36 |
| (…each subsequent toolbar button +40px x…) | | 36×36 |
| Zoom menu trigger | 16, 761 | 60×36 |

(Button spacing is a flat 40px center-to-center grid across the whole main toolbar.)
