# Excalidraw — Interaction Analysis

## 1. Mouse behavior per tool (Verified)

| Tool | Mouse behavior |
|---|---|
| Selection | Click selects topmost hit element (stroke-based hit-test for transparent-fill shapes, see `drawing-engine-analysis.md`); click-drag on empty canvas draws a marquee that selects only fully-contained elements; click-drag on a selected element's body moves it; click-drag a handle resizes; click-drag the rotation handle rotates. |
| Shape tools (Rectangle/Diamond/Ellipse/Arrow/Line) | Click-drag defines the shape's bounding box / endpoints; releasing commits the shape and (except when locked) reverts the active tool to Selection. |
| Draw (freehand) | Click-drag traces a freehand path; tool **stays active** after release (verified exception — see `drawing-engine-analysis.md` §1). |
| Text | Single click (no drag) places a text cursor and opens inline editing immediately. |
| Eraser | Click-drag over elements removes them; a hint ("Hold Alt to revert the elements marked for deletion") indicates an Alt-modifier revert path. |
| Hand (pan) | Click-drag pans the canvas (did not independently verify against the Selection tool's own space/scroll-wheel pan, but the dedicated tool obviously exists and is selectable). |

## 2. Keyboard shortcuts — authoritative list

The following was extracted **verbatim** from the app's own Help dialog (`?` key) via DOM text extraction, i.e. this is the product's own documented shortcut list, not our transcription of icons:

### Tools
| Action | Shortcut |
|---|---|
| Hand (panning tool) | H |
| Selection | V or 1 |
| Rectangle | R or 2 |
| Diamond | D or 3 |
| Ellipse | O or 4 |
| Arrow | A or 5 |
| Line | L or 6 |
| Draw | P or 7 |
| Text | T or 8 |
| Sticky note | N |
| Insert image | 9 |
| Eraser | E or 0 |
| Frame tool | F |
| Laser pointer | K |
| Bucket fill | B |
| Pick color from canvas | I, or Shift+S, or Shift+G |
| Edit line/arrow points | Ctrl+Enter |
| Edit text / add label | Enter |
| Add new line (text editor) | Enter or Shift+Enter |
| Finish editing (text editor) | Esc or Ctrl+Enter |
| Curved arrow | A, then click, click, click |
| Curved line | L, then click, click, click |
| Crop image | double-click or Enter |
| Finish image cropping | Enter or Esc |
| Keep selected tool active after drawing | Q |
| Prevent arrow binding | Ctrl (held while drawing) |
| Add/Update link for selected shape | Ctrl+K |
| Toggle shape type | Tab or Shift+Tab |

### View
| Action | Shortcut |
|---|---|
| Zoom in | Ctrl + (`+`/`=`) |
| Zoom out | Ctrl + (`-`) |
| Reset zoom | Ctrl+0 |
| Zoom to fit all elements | Shift+1 |
| Zoom to selection | Shift+2 |
| Zoom to fit all elements (enlarge) | Shift+3 *(only seen listed in Command Palette, not the Help dialog's View section)* |
| Move page up/down | PgUp/PgDn |
| Move page left/right | Shift+PgUp/PgDn |
| Zen mode | Alt+Z |
| Snap to objects | Alt+S |
| Toggle grid | Ctrl+' |
| View mode | Alt+R |
| Toggle light/dark theme | Alt+Shift+D |
| Canvas & Shape properties | Alt+/ |
| Find on canvas | Ctrl+F |
| Command palette | Ctrl+/ or Ctrl+Shift+P |

### Editor
| Action | Shortcut |
|---|---|
| Create a flowchart from a generic element | Ctrl + Arrow key |
| Navigate a flowchart | Alt + Arrow key |
| Move canvas | Space+drag or Wheel-drag |
| Reset the canvas | Ctrl+Delete |
| Delete | Delete |
| Cut / Copy / Paste | Ctrl+X / Ctrl+C / Ctrl+V |
| Paste as plaintext | Ctrl+Shift+V |
| Select all | Ctrl+A |
| Add element to selection | Shift+click |
| Deep select | Ctrl+click |
| Deep select within box, prevent dragging | Ctrl+drag |
| Copy to clipboard as PNG | Shift+Alt+C |
| Copy styles / Paste styles | Ctrl+Alt+C / Ctrl+Alt+V |
| Send to back / Bring to front | Ctrl+Shift+[ / Ctrl+Shift+] |
| Send backward / Bring forward | Ctrl+[ / Ctrl+] |
| Align top/bottom/left/right | Ctrl+Shift+Arrow key |
| Duplicate | Ctrl+D, or Alt+drag |
| Lock/unlock selection | Ctrl+Shift+L |
| Undo / Redo | Ctrl+Z / Ctrl+Shift+Z |
| Group / Ungroup selection | Ctrl+G / Ctrl+Shift+G |
| Wrap or unwrap selection (in frame) | W |
| Toggle text auto-resizing | Alt+W |
| Flip horizontal / vertical | Shift+H / Shift+V |
| Show stroke color picker | S |
| Show background color picker | G |
| Show font picker | Shift+F |
| Decrease / increase font size | Ctrl+Shift+< / Ctrl+Shift+> |

**Not in the Help dialog but found via the Command Palette listing** (also Verified, same extraction method): Draw to shape (Shift+X), Web Embed, Lasso selection, Text to diagram…, Mermaid to Excalidraw… (the last two strongly suggest an AI/diagram-generation feature gated elsewhere in the product — we did not open or test them).

### Directly re-tested and confirmed working via our own synthetic key dispatch (not just read from the dialog)
Ctrl+A (select all), Ctrl+Z/undo path indirectly via later tests, Ctrl+0 (reset zoom), Ctrl+= (zoom in, confirmed 100%→130% over 3 presses), Alt+Shift+D (theme toggle, confirmed round-trip light→dark→light), Ctrl+G (group, confirmed via resulting dashed outline), Ctrl+Shift+G (ungroup, confirmed via resulting solid per-element outlines), Delete (confirmed element removal + localStorage compaction).

**Methodology caveat**: our first attempts at multi-modifier/symbol shortcuts (e.g. Ctrl+=, Alt+Shift+D) silently failed until we added the correct `code` field (e.g. `"Equal"`, `"KeyD"`) to the synthetic `Input.dispatchKeyEvent` calls alongside the `key` and `modifiers` fields — Chrome happily set `ctrlKey`/`altKey`/`shiftKey` on the event, but the app apparently keys some of its shortcut matching off `event.code`. This was a tooling fix on our end, not an app bug; it's noted here so the shortcut list above should be read as "per the app's own documentation," cross-checked for a representative subset, rather than every single row individually re-verified.

## 3. Clipboard / duplicate

**Verified** (context menu text + shortcuts list, consistent across both the shape and empty-canvas context menus): standard Cut/Copy/Paste plus Excalidraw-specific clipboard formats — "Copy to clipboard as PNG", "Copy to clipboard as SVG", "Copy to clipboard as text", and a separate "Copy/Paste styles" (copies just the style properties, not the geometry, from one element to apply to another). "Duplicate" (Ctrl+D or Alt+drag) was exercised functionally via the panel button's presence; Alt+drag duplication specifically was not independently re-tested.

## 4. Undo/redo

**Verified present**: dedicated Undo/Redo buttons bottom-left next to the zoom control, each independently enabled/disabled (redo greyed out until an undo has occurred — observed in multiple screenshots where Redo appears visually dimmed/disabled by default). Ctrl+Z / Ctrl+Shift+Z documented in Help dialog. Did not perform an exhaustive multi-step undo/redo stress test (e.g., confirming undo across tool switches or style changes, not just geometry), so depth/granularity of the undo stack is **not independently verified** beyond "it exists and the buttons reflect available history."

## 5. Panning / zooming

**Verified**:
- Persistent on-canvas hint when the Selection tool is active and idle: "To move canvas, hold Scroll wheel or Space while dragging, or use the hand tool."
- Ctrl+(+)/Ctrl+(-)/Ctrl+0 zoom shortcuts work and update the bottom-left zoom readout (e.g., 100% → 130%).
- A dedicated Hand tool exists for touch/trackpad-friendly panning.
- Shift+1 / Shift+2 / Shift+3 "zoom to fit" family is documented; not independently re-tested by us (reasonable to assume reliable given it's a simple, well-documented first-party feature, but flagged as **not directly exercised**).

## 6. Drag-and-drop

Not independently tested (would require real OS-level file drag simulation, out of scope for our CDP-based testing harness). The Help/Command-palette entries "Insert image" and "Web Embed" imply drag-and-drop or paste-based image/embed insertion is supported; this is **Assumed** based on common Excalidraw knowledge and the presence of the toolbar slot/shortcut, not independently verified in this session.

## 7. Tool-switching behavior summary

Confirmed rule: **shape tools auto-return to Selection after one use; the Draw tool does not.** The "keep tool active" Lock toggle (Q) is the documented global override for the former group. This is a meaningful, deliberate UX distinction worth replicating thoughtfully in Sketchbin rather than assuming uniform "always revert" or "always stick" behavior across all tools.
