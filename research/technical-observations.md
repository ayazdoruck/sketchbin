# Excalidraw — Technical Observations

Everything in this file is drawn either from REA's `inspect_web_page` tool output (DOM/accessibility/network/storage metadata over CDP) or from direct `localStorage`/`Runtime.evaluate` reads over our own CDP connection. Nothing here comes from reading application source code, bundled JS, or any decompilation — this is strictly observable runtime/client-state behavior, consistent with the task's black-box scope.

## 1. Network behavior

**Verified** (REA `inspect_web_page`, 1.5s observation window, idle canvas with several drawn elements): **zero network requests** were recorded during the window. `counts.network_requests: 0`, `counts.websocket_connections: 0`. This is consistent with Excalidraw being a fully client-side, offline-capable SPA for its core drawing/editing/export functionality — no telemetry, autosave-to-server, or polling calls were observed while idle.

**Verified** (from `list_browser_targets` / CDP `/json/list`): a registered **Service Worker** at `https://excalidraw.com/sw.js` is active alongside the main page target, plus several unrelated browser-extension service workers belonging to the local Chromium build itself (not part of the Excalidraw origin — excluded from analysis). The presence of `sw.js` plus a Command-Palette entry "Install Excalidraw locally (PWA)" together strongly support (but, since we did not fetch/read `sw.js`'s contents, do not 100%-prove) that the app is a **Progressive Web App** with offline-capable asset caching.

**Not captured in this pass**: network activity during initial page load (our observation window started after the page had already settled), during an actual Open/Save-to-disk/Export action, or during a live-collaboration session (we deliberately did not start one). These remain open items.

## 2. Storage

**Verified** (direct `localStorage` enumeration):

| Key | Size (chars) | Purpose (inferred from content) |
|---|---|---|
| `excalidraw` | ~6,640 (grows with scene complexity) | The scene's element array (geometry + style + metadata per element) |
| `excalidraw-state` | ~2,134 | Editor/app state: current tool defaults, grid/snap settings, zoom, scroll position, view background, scene name, etc. |
| `excalidraw-theme` | 5 | Theme preference (`"light"`/`"dark"`) |
| `i18nextLng` | 2 | UI language preference (confirms the `i18next` localization library is in use) |
| `version-files` | 13 | Small versioning/migration marker (exact semantics not decoded) |
| `version-dataState` | 13 | Small versioning/migration marker (exact semantics not decoded) |

**Verified** (REA `inspect_web_page` summary): origin storage usage reported as **2,465,294 bytes** (~2.4 MB) against a browser-reported quota of ~4.99 GB — the 2.4MB figure reflects IndexedDB/cache storage used by the PWA's asset caching (service worker) in addition to the much smaller localStorage payloads above, since our few localStorage keys alone sum to only a few KB.

**Verified, by direct test** (see `drawing-engine-analysis.md` §8 for the full walkthrough): deleting a selected element removes it entirely from the persisted `localStorage['excalidraw']` array after the debounced save settles (roughly ≤1.5s) — the persisted snapshot does **not** retain soft-deleted/tombstoned entries, even though every element has an `isDeleted` field (presumably used for transient/in-memory bookkeeping such as undo history or collaboration sync, not for the persisted local snapshot).

**Verified element schema** (sample read directly from storage, not reconstructed from guesswork):
```json
{
  "id": "OFssrqZ-NPF6B6DcdBoPa", "type": "rectangle",
  "x": 300, "y": 50, "width": 350, "height": 200, "angle": 0,
  "strokeColor": "#1e1e1e", "backgroundColor": "transparent",
  "fillStyle": "solid", "strokeWidth": 2, "strokeStyle": "solid",
  "roughness": 1, "opacity": 100,
  "groupIds": ["MVtL1wOhY7srb5f7pHhrE"], "frameId": null,
  "index": "a9", "roundness": {"type": 3},
  "seed": 950263031, "version": 29, "versionNonce": 292251641,
  "isDeleted": false,
  "boundElements": [{"id": "d31M-G5P0ZShgNyPkag_9", "type": "arrow"}],
  "updated": 1797454754230, "created": 1797454540721,
  "link": null, "locked": false
}
```

**Verified app-state schema** (abbreviated; full dump available on request): includes `showWelcomeScreen`, `theme`, a full set of `currentItem*` style defaults (background, arrowheads, font, opacity, roughness, stroke variability, stroke color, roundness, arrow type, stroke style/width, text align), `cursorButton`, `activeTool` (with `locked` flag — the "keep tool active" state lives here), `penMode`/`penDetected` (stylus/pen input detection), `exportBackground`/`exportScale`/`exportEmbedScene`/`exportWithDarkMode` (mirrors the Export dialog's own toggles, confirming the dialog just edits this state), `gridSize`/`gridStep`/`gridModeEnabled`, `isBindingEnabled`/`bindingPreference`, `isMidpointSnappingEnabled`, `inputDevice`, `minimapEnabled`, `name` (auto-generated scene name, e.g. `"Untitled-2026-12-16-2353"`), `scrollX`/`scrollY`, `viewBackgroundColor`, `zenModeEnabled`, `zoom.value`, `boxSelectionMode` (`"contain"` — directly explains the marquee-selection behavior verified in `drawing-engine-analysis.md`), `bindMode` (`"orbit"`), and a `stats` panel-open flag.

## 3. DOM / accessibility footprint

**Verified** (REA `inspect_web_page` summary, idle canvas with ~8 elements and one open panel): `dom.total_nodes: 319`, `accessibility.total_nodes: 167`. This is a notably **lean** DOM for a feature-rich editor — strongly consistent (Inferred) with the canvas content itself being drawn via `<canvas>` 2D rendering rather than one DOM node per shape (which would make DOM node count scale with scene complexity; ours stayed flat regardless of how many shapes were on-canvas, since the shapes are pixels, not elements).

## 4. Performance characteristics

We did not run a dedicated performance/profiling pass (no `observe_web_execution` timeline was captured). Qualitative observations from normal interactive use over this session: tool switching, dragging, resizing, and rotation all produced visually fluid intermediate frames in every screenshot sequence we captured (no stuck/garbled intermediate states), and the app remained responsive through ~35 sequential scripted interactions plus several dialog open/closes without any observed slowdown, error overlay, or crash. This is a qualitative impression from manual testing, not a benchmark — **flagged explicitly as not rigorous**.

## 5. Frameworks / libraries (circumstantial, non-invasive signals only)

We deliberately did not fetch or read any JavaScript source (out of scope per the task's instructions to avoid extracting proprietary source/assets). The only framework-adjacent signals we allowed ourselves came from **observable runtime behavior**, not source inspection:
- `i18nextLng` localStorage key → **Inferred**: `i18next` (or a very similarly-keyed library) is used for localization.
- Class name patterns visible in the DOM during element queries (e.g. `.excalidraw`, `.App-menu__left`, `.App-toolbar`, `.Island`) → **Inferred**: BEM-like, hand-authored CSS class naming rather than a utility-class framework (no Tailwind-style atomic classes were observed in any selector we queried) — a weak signal only, not confirmed against a stylesheet dump.
- No React DevTools / framework fingerprinting was attempted; we make **no claim** about the underlying UI framework beyond the above incidental naming observation.

## 6. Responsiveness mechanism

**Verified**: the toolbar's relocation from top to bottom at a 390px-wide mobile viewport, and its simultaneous restyling into a condensed control set, happened immediately upon re-rendering at the new viewport size with no separate reload required — consistent (Inferred) with CSS media queries / JS viewport-width breakpoints rather than a separate mobile build or server-side rendering path, since this is the same single-page app instance responding live to a `Emulation.setDeviceMetricsOverride` change.
