# Excalidraw — Application Overview

Research method note: all findings below come from black-box observation of the public web app at `https://excalidraw.com`, driven with a headless Chromium instance (`/usr/bin/chromium`) under direct CDP control (mouse drag/click, keyboard events, screenshots) plus REA's `inspect_web_page` for DOM/accessibility/network/storage metadata. No account was created, no other users' data was accessed, and no attempt was made to read application source code or bypass any access control. See `limitations-and-assumptions.md` for tooling caveats.

## 1. Purpose

Excalidraw is a browser-based, infinite-canvas **diagramming and sketching tool** with a deliberate "hand-drawn" / whiteboard visual style. It targets quick diagrams, wireframes, flowcharts, and freeform sketches rather than precision vector design. **Verified**: the empty-canvas onboarding copy states this directly ("Pick a tool & Start drawing!") and the entire toolset (rectangle, diamond, ellipse, arrow, line, freehand draw, text, sticky note) is oriented at fast diagram/whiteboard creation rather than pixel-precise design work.

## 2. High-level structure

**Verified** (from DOM/accessibility inspection and screenshots):

- A single full-viewport `<canvas>` application (SPA) with no traditional page navigation/routing observed — the entire product lives at one URL (`https://excalidraw.com/`) and opens directly into the editor.
- Chrome around the canvas consists of floating "islands" (rounded white panels with soft shadows) rather than a fixed classic toolbar/menu bar layout:
  - Top-center: main drawing **toolbar** (tool selection).
  - Top-left: hamburger **main menu** button.
  - Top-right: "Try Excalidraw+" promo pill, **Share** button, and a panels/library toggle button.
  - Left side (appears only when something is selected or a drawing tool is active): **properties panel** (stroke, background, style controls).
  - Bottom-left: **zoom control** + undo/redo buttons + minimap toggle.
  - Bottom-right: **theme/verified badge** icon and **Help** (shortcuts) icon.
- No visible top-level navigation, tabs, or multi-page routing — it is a single persistent canvas/document per browser session (see `workflows.md` for how multiple drawings are handled via "scenes").

## 3. Main workflows (verified, detailed in `workflows.md`)

1. Open the app → land directly on an empty infinite canvas with onboarding hints.
2. Pick a drawing tool from the toolbar (click or keyboard shortcut) and draw on the canvas.
3. Select/adjust elements via the left properties panel (color, stroke, fill, opacity, layering, alignment).
4. Organize elements: multi-select, group/ungroup, align/distribute, reorder (z-index).
5. Export the scene (PNG/SVG/clipboard) or share it (P2P live collaboration session, or a read-only shareable link).
6. Reload the browser → the drawing persists automatically (browser-local storage; see `technical-observations.md`).

## 4. Responsive behavior

**Verified** (via CDP `Emulation.setDeviceMetricsOverride` at 390×844, device-scale 2, mobile flag on):

- At mobile viewport width the toolbar **relocates from the top of the screen to the bottom**, and is visually restyled into a single horizontal pill containing a reduced/condensed set of tools (hand, selection, draw/pen, eraser, rectangle, arrow, text, and an overflow "more" button) rather than showing every tool.
- Undo/redo controls move to sit just above the bottom toolbar, right-aligned.
- The top bar keeps only a hamburger menu (top-left) and a single icon (top-right) that appears to consolidate the panels/share/library controls that occupy three separate controls on desktop.
- **Limitation**: because the CDP emulation override reverted when the controlling WebSocket session disconnected (a byproduct of our tooling, not the product), we captured the mobile **toolbar layout** convincingly but did not get a second, in-session confirmation of how the full properties panel (left "Island") lays out on narrow viewports (e.g., whether it becomes a bottom sheet). This is flagged as an open item in `limitations-and-assumptions.md`.

## 5. Empty-state / onboarding

**Verified** (first-load screenshot): the empty canvas shows:
- Hand-drawn-style arrows/annotations pointing at UI chrome ("Export, preferences, languages, …" pointing at the main menu; "Pick a tool & Start drawing!" pointing at the toolbar; "Shortcuts & help" pointing at the bottom-right help icon).
- Centered Excalidraw wordmark/logo.
- A persistence warning: *"Your drawings are saved in your browser's storage. Browser storage can be cleared unexpectedly. Save your work to a file regularly to avoid losing it."*
- A small quick-actions list: **Open** (Ctrl+O), **Help** (?), **Live collaboration…**, **Sign up**.

This onboarding state disappears once any element exists on the canvas (confirmed: it was absent from every post-drawing screenshot).

## 6. Identity / branding cues (for contrast with Sketchbin, not for copying)

**Verified**: product name "Excalidraw", wordmark with a two-tone crossed-pencils icon, primary brand accent color `#6965DB` (measured via computed style on the Share button), a hand-drawn marker-style display font for the logo and on-canvas text, and a clean sans-serif (`Assistant`, a Google Font) for all UI chrome text. Full tokens in `visual-design-system.md`.

## 7. Account model

**Verified**: the app is fully usable with **no login**. "Sign up" exists as an option in the main menu and context menus (e.g., empty-canvas menu) and an upsell pill ("Try Excalidraw+ — 14-day free trial") is always visible, but no feature we tested (drawing, exporting, local persistence, keyboard shortcuts, dark mode) required an account.
**Inferred**: account/sign-up likely unlocks Excalidraw+ (a separate hosted/paid product) and possibly persistent cloud scenes, but we did not sign up and cannot verify what it unlocks — flagged as an assumption.
