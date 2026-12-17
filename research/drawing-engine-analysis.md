# Excalidraw — Drawing Engine Behavior (Black-Box)

Everything here is behavior observed by actually drawing/manipulating elements via direct CDP mouse/keyboard dispatch (mousedown → move → mouseup sequences at real pixel coordinates) against the live canvas, screenshotted at each step. We have **no visibility into source code** — all explanations of *why* something behaves a certain way are explicitly marked Inferred or Assumed.

## 1. Shape creation

| Tool | Verified behavior |
|---|---|
| Rectangle | Click-drag from corner to corner creates a rectangle. Default style: black (`#1e1e1e`) stroke, transparent fill, **rounded corners** by default ("Edges: Round" is the default, confirmed in properties panel and in localStorage app-state `currentItemRoundness: "round"`), medium stroke width, solid style, "Artist"-level sloppiness (hand-drawn jitter) by default. |
| Diamond | Same drag model; rounded-corner diamond by default. |
| Ellipse | Same drag model, bounding-box-constrained ellipse. |
| Arrow | Drag from a start point to an end point draws a straight (default "curved" per state, visually near-straight for a 2-point drag) arrow with an arrowhead at the end only by default. **Binds to shapes** — see §3. |
| Line | Same drag model as arrow, no arrowhead. |
| Draw (freehand/pencil) | Mousedown-drag-mouseup traces a freehand pressure-style stroke. **Verified distinctive behavior**: unlike every shape tool above, the Draw tool does **not** auto-switch back to the Selection tool after completing a stroke — it stays active for consecutive strokes, confirmed by checking `aria-pressed` on the toolbar button after a stroke (`true`) while the "keep tool active" lock toggle was confirmed **off** (`false`) at the same time. This is a deliberate per-tool exception, not a global lock setting. |
| Text | Click (no drag) drops a text cursor; typing enters text directly inline, Escape commits it. |

### Tool-reversion rule (verified)
After completing one rectangle/diamond/ellipse/arrow/line, the active tool automatically reverts to **Selection** (`toolbar-selection` becomes `aria-pressed=true`, the shape tool becomes `false`). This confirms the common "draw once, then select" interaction model. The **Lock** toolbar toggle ("Keep selected tool active after drawing", shortcut Q) is the documented way to override this and keep a shape tool active across multiple draws — we verified the toggle exists and its label, but did not separately confirm its effect on every tool type (reasonable to assume it works for all shape tools; not independently re-tested after the Draw-tool finding above).

## 2. Selection / hit-testing

**Verified, important nuance**: a shape with a **transparent background** is only hit-testable by its **stroke/outline**, not its interior. We confirmed this directly:
- Clicking the interior of an unfilled rectangle (no stroke underneath the cursor) produced **no selection** (no bounding box, no properties panel appeared).
- Clicking the same rectangle's border line, a few pixels away, selected it immediately.

This means an Excalidraw-style app must implement path-based (stroke) hit-testing for transparent shapes rather than naive bounding-box hit-testing, or users could never "see through" overlapping unfilled shapes to whatever is underneath/behind them.

**Verified**: rubber-band ("marquee") selection by dragging on empty canvas only selects elements whose bounding box is **fully contained** within the drag rectangle — a shape that is merely intersected/overlapped but not fully enclosed is excluded. This was both observed visually (a rectangle whose top was outside the marquee was excluded while fully-enclosed shapes were included) and corroborated by the persisted app-state key `"boxSelectionMode":"contain"` read directly from `localStorage`.

## 3. Arrow/line binding to shapes

**Verified, multi-step test**:
1. Drew rectangle A and diamond B.
2. Drew an arrow starting near A's edge and ending near B's edge (not touching exactly) — the arrow's drawn endpoints visually snapped to each shape's boundary.
2. Selected shape A (by its border) and dragged it to a new position elsewhere on the canvas.
3. Re-screenshotted: the arrow's **tail end moved and re-angled itself automatically** to stay attached to A's new edge position, while its head remained attached to B — i.e., the arrow is genuinely data-bound to both shapes, not just visually coincidental.
4. Separately, rotating a bound rectangle (see §5) kept the arrow's attached endpoint tracking the rotated shape's new edge.

Corroborated at the data level: a rectangle's persisted JSON (read from `localStorage['excalidraw']`) includes a `"boundElements":[{"id":"...","type":"arrow"}]` array referencing the arrow — confirming the binding is a genuine bidirectional reference in the element's own stored data, not a rendering-time coincidence.

**Verified** (from the empty-canvas context menu): binding is a toggleable global setting — "Arrow binding" appears as a checked menu item, implying it can be globally disabled so arrows never bind. Not independently tested with the setting turned off.

## 4. Multi-select, grouping, alignment

- **Multi-select**: drag a marquee (contain-only, see §2) or Shift-click additional elements (shortcut confirmed in Help dialog: "Add element to selection: Shift + click"; also "Deep select: Ctrl + click" and "Deep select within box, and prevent dragging: Ctrl + drag" — these last two were not independently exercised, flagged as **assumed-reliable-from-documentation** only, not directly verified by us).
- **Grouping** (Ctrl+G / "Group selection" in panel or context menu): verified — turns N independently-outlined selected elements into a single element with one **dashed** bounding box and no interior per-element outlines; the properties panel for a grouped selection gains dedicated **Align** controls and an "Ungroup selection" action replaces "Group selection".
- **Ungrouping** (Ctrl+Shift+G): verified — returns to independent per-element solid outlines inside the (still multi-selected) dashed-less selection box.
- **Proportional group resize**: verified — dragging a corner handle of a *grouped* selection's bounding box scales every member element together (sizes, relative offsets, and even text/arrow proportions scaled in lockstep), confirmed visually by a clear before/after screenshot pair.
- **Align/Distribute**: 8 controls (align left/h-center/right/distribute-h, align top/v-center/bottom/distribute-v) appear only for multi-element selections; button presence verified, exact pixel-snapping math not independently re-validated.

## 5. Resize and rotate (single element)

**Verified** on a single selected rectangle:
- 8 square handles (4 corners + 4 edge midpoints) + 1 circular rotation handle offset above the top edge, connected by a thin stem.
- Dragging a corner handle resizes the shape (freeform, not verified whether aspect ratio is preserved by default or only with a modifier key — not tested).
- Dragging the rotation handle rotates the shape freely around its center; the selection bounding box and all 8 resize handles rotate together with the shape to remain edge/corner-aligned to the rotated shape, confirmed by screenshot (rectangle rotated ~25°, handles followed).
- A bound arrow's attachment point **follows rotation** too (see §3) — i.e., binding survives rotation, not just translation.

## 6. Eraser

**Verified**: selecting the Eraser tool and dragging across elements removes them; while the Eraser tool is active, a hint line appears: *"Hold Alt to revert the elements marked for deletion"* — implying a two-phase mark-then-commit erase model where Alt lets you "unmark" something you just passed over before releasing, rather than instant, irreversible per-pixel erasure. We did not specifically test the Alt-revert behavior interactively (reasonable to flag as **inferred from the UI's own hint text**, not independently exercised).

## 7. Z-order / layering

**Verified controls** (properties panel "Layers" section and context-menu/shortcuts): Send to back (Ctrl+Shift+[), Send backward (Ctrl+[), Bring forward (Ctrl+]), Bring to front (Ctrl+Shift+]). Not independently re-verified by drawing overlapping shapes and confirming visual stacking change (time-boxed out of scope for this pass) — flagged as **documented-but-not-re-tested**.

## 8. Persisted element data shape (verified via localStorage, not source code)

A representative element read directly from the browser's `localStorage['excalidraw']` JSON array (our own test rectangle):

```json
{
  "id": "OFssrqZ-NPF6B6DcdBoPa",
  "type": "rectangle",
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

This is a **verified observation** (directly read from the browser's own storage, not decompiled/extracted from source) and gives Sketchbin a very concrete reference schema to riff on independently:
- `index` is a short sortable string ("a9") rather than a numeric z-index — **Inferred**: consistent with a fractional-indexing scheme for z-order, which avoids re-writing every element's index on a single reorder. We did not verify the exact algorithm.
- `seed` + `roughness` — **Inferred**: a per-element random seed paired with a jitter/roughness amount is consistent with a "hand-drawn renderer" approach (e.g., something akin to the well-known `rough.js` library's API shape), used to keep a shape's wobbly look stable across re-renders/pans/zooms instead of re-randomizing every frame. We did not verify which rendering library is used.
- `version` / `versionNonce` — **Inferred**: consistent with a last-write-wins conflict-resolution scheme useful for the live-collaboration feature; not independently verified against collaboration network traffic.
- `isDeleted` field exists on every element (seen as `false` on all live elements) and is a reasonable field to have for a soft-delete/tombstone/CRDT-merge pattern (**Inferred** use case: undo history and/or the live-collaboration sync protocol). However, we explicitly **tested** what happens to the *persisted* `localStorage['excalidraw']` array after deleting a selected element (select ellipse by its border → Delete key → wait ~1.5s for the debounced save → re-read localStorage): the element count dropped (8 → 7) and the deleted ellipse was **completely absent** from the array — not present with `isDeleted:true`. So whatever tombstone/undo bookkeeping may exist only transiently in memory, the **persisted browser-storage snapshot is compacted** and does not keep deleted elements around. This corrects an earlier draft assumption of ours that tombstones persist to localStorage — they do not, based on direct testing.
- `boundElements` is bidirectional — confirmed from the rectangle's side; we did not separately dump the arrow's own JSON to confirm its matching back-reference, so that half is **Inferred** by symmetry, not directly read.
