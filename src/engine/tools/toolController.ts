import type { ElementMap, Point, SketchElement } from '../../types/elements'
import { useSceneStore, expandSelectionToGroups, frameChildrenIds } from '../../state/sceneStore'
import { useUiStore, type ToolType } from '../../state/uiStore'
import {
  createDiamond,
  createDraw,
  createEllipse,
  createFrame,
  createLinear,
  createPolygon,
  createRectangle,
  createStar,
  createStickyNote,
  createText,
  createTriangle,
} from '../elements/factory'
import { normalizeRelativePoints, rotatedElementBounds, mergeBounds } from '../geometry/bounds'
import { findHandleAt, hitTestElement, hitTestElementFill, elementsIntersectRect, type ResizeHandle } from '../geometry/hitTest'
import { rotatePoint } from '../geometry/vector'
import { resizeBox, scalePoints, snapAngle, type ResizeBox } from '../elements/resize'
import { computeSnap, snapThresholdScene, type SnapGuide } from '../geometry/snapping'
import { HANDLE_SIZE, ROTATION_HANDLE_OFFSET } from '../render/sceneRenderer'

/**
 * Handle hit-test geometry must scale with zoom exactly like the selection overlay draws it
 * (`sceneRenderer.ts#drawSelectionOverlay`), or a handle that is visually at one position gets
 * hit-tested at another — at zoom 1 the error is zero (masking the bug), but at any other zoom the
 * rotation handle in particular becomes unclickable. A few extra scene units of padding (converted
 * through zoom) keeps the click target comfortably larger than the drawn handle, matching normal
 * hit-target UX conventions.
 */
const handleHitRadius = (zoom: number): number => (HANDLE_SIZE / 2 + 4) / zoom
const handleRotationOffset = (zoom: number): number => ROTATION_HANDLE_OFFSET / zoom
import { computeBoundArrowUpdates, createBindingForPoint, findBindableShapeAt } from '../elements/bindings'

const nextFrameName = (elements: ElementMap): string => {
  const frameCount = Object.values(elements).filter((el) => el.type === 'frame').length
  return `Frame ${frameCount + 1}`
}

export interface PointerInfo {
  scenePoint: Point
  shiftKey: boolean
  altKey: boolean
}

export interface Marquee {
  x: number
  y: number
  width: number
  height: number
}

type DragMode = 'move' | 'resize' | 'rotate' | 'marquee' | 'pan' | 'draw-line' | 'draw-freehand' | 'draw-shape' | 'erase'

interface ElementStart {
  x: number
  y: number
  width: number
  height: number
  angle: number
  points?: Point[]
}

interface DragState {
  mode: DragMode
  startScene: Point
  startScreenViewport?: { scrollX: number; scrollY: number }
  handle?: ResizeHandle
  targetId?: string
  elementsStart: Map<string, ElementStart>
  originBounds?: { minX: number; minY: number; maxX: number; maxY: number }
  draftId?: string
  freehandPoints?: Point[]
  moved: boolean
  erasedIds?: Set<string>
}

const CLICK_THRESHOLD = 3

export class ToolController {
  private drag: DragState | null = null
  onMarqueeChange: ((m: Marquee | null) => void) | null = null
  onSnapGuidesChange: ((guides: SnapGuide[]) => void) | null = null

  /** Frames render behind everything (see `sceneRenderer.ts`) regardless of their position in
   * `elementOrder`, so hit-testing mirrors that: a click only resolves to a frame if nothing else —
   * namely one of its members — was hit first. This is what makes "click empty space inside a frame
   * to select the frame, click a member to select the member" work regardless of insertion order. */
  private topHitAt(point: Point, includeLocked = false): SketchElement | null {
    const { elements, elementOrder } = useSceneStore.getState()
    for (let i = elementOrder.length - 1; i >= 0; i--) {
      const el = elements[elementOrder[i]]
      if (el && el.type !== 'frame' && hitTestElementFill(point, el, includeLocked)) return el
    }
    for (let i = elementOrder.length - 1; i >= 0; i--) {
      const el = elements[elementOrder[i]]
      if (el && el.type === 'frame' && hitTestElementFill(point, el, includeLocked)) return el
    }
    return null
  }

  pointerDown(info: PointerInfo, forceTool?: ToolType): void {
    const ui = useUiStore.getState()
    const scene = useSceneStore.getState()
    const tool = forceTool ?? ui.activeTool

    if (tool === 'pan') {
      this.drag = { mode: 'pan', startScene: info.scenePoint, startScreenViewport: { scrollX: ui.viewport.scrollX, scrollY: ui.viewport.scrollY }, elementsStart: new Map(), moved: false }
      return
    }

    if (tool === 'eraser') {
      scene.beginHistoryEntry()
      const hit = this.topHitAt(info.scenePoint)
      const erased = new Set<string>()
      if (hit) {
        scene.removeElements([hit.id])
        erased.add(hit.id)
      }
      this.drag = { mode: 'erase', startScene: info.scenePoint, elementsStart: new Map(), moved: erased.size > 0, erasedIds: erased }
      return
    }

    if (tool === 'selection') {
      this.startSelectionDrag(info, scene)
      return
    }

    if (tool === 'text') {
      scene.beginHistoryEntry()
      const el = createText(info.scenePoint.x, info.scenePoint.y, ui.style)
      el.width = 120
      el.height = ui.style.fontSize * 1.25
      scene.addElement(el)
      scene.setSelectedIds([el.id])
      scene.setEditingTextId(el.id)
      ui.setActiveTool('selection')
      this.drag = null
      return
    }

    // Shape / line / arrow / draw creation
    scene.beginHistoryEntry()
    let el: SketchElement
    if (tool === 'rectangle') el = createRectangle(info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'diamond') el = createDiamond(info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'ellipse') el = createEllipse(info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'triangle') el = createTriangle(info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'star') el = createStar(info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'polygon') el = createPolygon(info.scenePoint.x, info.scenePoint.y, ui.style, ui.polygonSides)
    else if (tool === 'frame') el = createFrame(info.scenePoint.x, info.scenePoint.y, ui.style, nextFrameName(scene.elements))
    else if (tool === 'sticky-note') el = createStickyNote(info.scenePoint.x, info.scenePoint.y)
    else if (tool === 'line') el = createLinear('line', info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'arrow') el = createLinear('arrow', info.scenePoint.x, info.scenePoint.y, ui.style)
    else if (tool === 'draw') el = createDraw(info.scenePoint.x, info.scenePoint.y, ui.style)
    else return

    scene.addElement(el)
    scene.setSelectedIds([el.id])

    const mode: DragMode = tool === 'draw' ? 'draw-freehand' : tool === 'line' || tool === 'arrow' ? 'draw-line' : 'draw-shape'
    this.drag = {
      mode,
      startScene: info.scenePoint,
      elementsStart: new Map(),
      draftId: el.id,
      freehandPoints: mode === 'draw-freehand' ? [{ x: info.scenePoint.x, y: info.scenePoint.y }] : undefined,
      moved: false,
    }
  }

  private startSelectionDrag(info: PointerInfo, scene: ReturnType<typeof useSceneStore.getState>): void {
    const selected = scene.getSelectedElements()

    if (selected.length > 0) {
      const bounds = selected.length === 1
        ? { minX: selected[0].x, minY: selected[0].y, maxX: selected[0].x + selected[0].width, maxY: selected[0].y + selected[0].height }
        : mergeBounds(selected.map((el) => rotatedElementBounds(el)))
      const angle = selected.length === 1 ? selected[0].angle : 0
      const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
      const localPoint = angle === 0 ? info.scenePoint : rotatePoint(info.scenePoint, center, -angle)
      const zoom = useUiStore.getState().viewport.zoom
      const handle = findHandleAt(localPoint, bounds, 0, handleHitRadius(zoom), handleRotationOffset(zoom))

      if (handle === 'rotation' && selected.length === 1) {
        scene.beginHistoryEntry()
        this.drag = {
          mode: 'rotate',
          startScene: info.scenePoint,
          elementsStart: new Map([[selected[0].id, { x: selected[0].x, y: selected[0].y, width: selected[0].width, height: selected[0].height, angle: selected[0].angle }]]),
          moved: false,
        }
        return
      }
      if (handle) {
        scene.beginHistoryEntry()
        const startsMap = new Map<string, ElementStart>()
        for (const el of selected) startsMap.set(el.id, { x: el.x, y: el.y, width: el.width, height: el.height, angle: el.angle, points: 'points' in el ? [...el.points] : undefined })
        this.drag = { mode: 'resize', startScene: info.scenePoint, handle, elementsStart: startsMap, originBounds: bounds, moved: false }
        return
      }
    }

    const hit = this.topHitAt(info.scenePoint)
    if (hit) {
      const nextSelection = info.shiftKey
        ? scene.selectedIds.includes(hit.id)
          ? scene.selectedIds.filter((id) => id !== hit.id)
          : [...scene.selectedIds, hit.id]
        : scene.selectedIds.includes(hit.id)
          ? scene.selectedIds
          : [hit.id]
      scene.setSelectedIds(expandSelectionToGroups(scene.elements, nextSelection))

      scene.beginHistoryEntry()
      const currentSelection = useSceneStore.getState().selectedIds
      const selectedFrameIds = currentSelection.filter((id) => scene.elements[id]?.type === 'frame')
      const idsToCapture = new Set([...currentSelection, ...frameChildrenIds(scene.elements, selectedFrameIds)])
      const startsMap = new Map<string, ElementStart>()
      for (const id of idsToCapture) {
        const el = scene.elements[id]
        if (el) startsMap.set(id, { x: el.x, y: el.y, width: el.width, height: el.height, angle: el.angle, points: 'points' in el ? [...el.points] : undefined })
      }
      this.drag = { mode: 'move', startScene: info.scenePoint, elementsStart: startsMap, moved: false }
      return
    }

    if (!info.shiftKey) scene.clearSelection()
    this.drag = { mode: 'marquee', startScene: info.scenePoint, elementsStart: new Map(), moved: false }
  }

  pointerMove(info: PointerInfo): void {
    if (!this.drag) return
    const scene = useSceneStore.getState()
    const ui = useUiStore.getState()
    const dx = info.scenePoint.x - this.drag.startScene.x
    const dy = info.scenePoint.y - this.drag.startScene.y
    if (Math.hypot(dx, dy) > CLICK_THRESHOLD) this.drag.moved = true

    switch (this.drag.mode) {
      case 'pan': {
        const start = this.drag.startScreenViewport!
        ui.setViewport({ scrollX: start.scrollX + dx, scrollY: start.scrollY + dy })
        return
      }
      case 'erase': {
        const hit = this.topHitAt(info.scenePoint)
        if (hit && !this.drag.erasedIds!.has(hit.id)) {
          scene.removeElements([hit.id])
          this.drag.erasedIds!.add(hit.id)
          this.drag.moved = true
        }
        return
      }
      case 'marquee': {
        const rect = { x: Math.min(this.drag.startScene.x, info.scenePoint.x), y: Math.min(this.drag.startScene.y, info.scenePoint.y), width: Math.abs(dx), height: Math.abs(dy) }
        this.onMarqueeChange?.(rect)
        const within = elementsIntersectRect(Object.values(scene.elements), { minX: rect.x, minY: rect.y, maxX: rect.x + rect.width, maxY: rect.y + rect.height })
        scene.setSelectedIds(within.map((e) => e.id))
        return
      }
      case 'move': {
        const draggedIds = new Set(this.drag.elementsStart.keys())
        const otherBounds = Object.values(scene.elements)
          .filter((el) => !draggedIds.has(el.id))
          .map((el) => rotatedElementBounds(el))
        const draggedBounds = mergeBounds(
          [...this.drag.elementsStart.values()].map((s) => ({ minX: s.x + dx, minY: s.y + dy, maxX: s.x + dx + s.width, maxY: s.y + dy + s.height })),
        )
        const snap =
          otherBounds.length > 0 ? computeSnap(draggedBounds, otherBounds, snapThresholdScene(ui.viewport.zoom)) : { dx: 0, dy: 0, guides: [] }
        const finalDx = dx + snap.dx
        const finalDy = dy + snap.dy
        const updates = [...this.drag.elementsStart.entries()].map(([id, s]) => ({ id, patch: { x: s.x + finalDx, y: s.y + finalDy } }))
        scene.updateElements(updates)
        this.syncBoundArrows(draggedIds)
        this.onSnapGuidesChange?.(snap.guides)
        return
      }
      case 'resize': {
        this.applyResize(info, scene)
        this.syncBoundArrows(new Set(this.drag.elementsStart.keys()))
        return
      }
      case 'rotate': {
        const [[id, s]] = [...this.drag.elementsStart.entries()]
        const center = { x: s.x + s.width / 2, y: s.y + s.height / 2 }
        let angle = Math.atan2(info.scenePoint.x - center.x, -(info.scenePoint.y - center.y))
        if (info.shiftKey) angle = snapAngle(angle)
        scene.updateElement(id, { angle })
        return
      }
      case 'draw-shape': {
        const id = this.drag.draftId!
        const start = this.drag.startScene
        let w = info.scenePoint.x - start.x
        let h = info.scenePoint.y - start.y
        if (info.shiftKey) {
          const size = Math.max(Math.abs(w), Math.abs(h))
          w = Math.sign(w || 1) * size
          h = Math.sign(h || 1) * size
        }
        const x = info.altKey ? start.x - w : w < 0 ? start.x + w : start.x
        const y = info.altKey ? start.y - h : h < 0 ? start.y + h : start.y
        const width = info.altKey ? Math.abs(w) * 2 : Math.abs(w)
        const height = info.altKey ? Math.abs(h) * 2 : Math.abs(h)
        scene.updateElement(id, { x, y, width: Math.max(width, 1), height: Math.max(height, 1) })
        return
      }
      case 'draw-line': {
        const id = this.drag.draftId!
        const start = this.drag.startScene
        let end = info.scenePoint
        if (info.shiftKey) {
          const angle = snapAngle(Math.atan2(end.y - start.y, end.x - start.x))
          const dist = Math.hypot(end.x - start.x, end.y - start.y)
          end = { x: start.x + Math.cos(angle) * dist, y: start.y + Math.sin(angle) * dist }
        }
        const normalized = normalizeRelativePoints([{ x: start.x, y: start.y }, end])
        scene.updateElement(id, normalized)
        return
      }
      case 'draw-freehand': {
        const id = this.drag.draftId!
        const pts = this.drag.freehandPoints!
        const last = pts[pts.length - 1]
        if (Math.hypot(info.scenePoint.x - last.x, info.scenePoint.y - last.y) > 2) {
          pts.push({ x: info.scenePoint.x, y: info.scenePoint.y })
          scene.updateElement(id, normalizeRelativePoints(pts))
        }
        return
      }
    }
  }

  private applyResize(info: PointerInfo, scene: ReturnType<typeof useSceneStore.getState>): void {
    const drag = this.drag!
    const handle = drag.handle!
    if (handle === 'rotation') return

    if (drag.elementsStart.size === 1) {
      const [[id, s]] = [...drag.elementsStart.entries()]
      const center = { x: s.x + s.width / 2, y: s.y + s.height / 2 }
      const localStart = s.angle === 0 ? drag.startScene : rotatePoint(drag.startScene, center, -s.angle)
      const localCurrent = s.angle === 0 ? info.scenePoint : rotatePoint(info.scenePoint, center, -s.angle)
      const dx = localCurrent.x - localStart.x
      const dy = localCurrent.y - localStart.y
      const origin: ResizeBox = { x: s.x, y: s.y, width: s.width, height: s.height }
      const next = resizeBox(origin, handle, dx, dy, info.shiftKey, info.altKey)
      const patch: Partial<SketchElement> = { x: next.x, y: next.y, width: next.width, height: next.height }
      if (s.points) (patch as { points?: Point[] }).points = scalePoints(s.points, origin, next)
      scene.updateElement(id, patch)
      return
    }

    const origin = drag.originBounds!
    const originBox: ResizeBox = { x: origin.minX, y: origin.minY, width: origin.maxX - origin.minX, height: origin.maxY - origin.minY }
    const dx = info.scenePoint.x - drag.startScene.x
    const dy = info.scenePoint.y - drag.startScene.y
    const next = resizeBox(originBox, handle, dx, dy, info.shiftKey, info.altKey)
    const scaleX = originBox.width === 0 ? 1 : next.width / originBox.width
    const scaleY = originBox.height === 0 ? 1 : next.height / originBox.height

    const updates = [...drag.elementsStart.entries()].map(([id, s]) => {
      const patch: Partial<SketchElement> = {
        x: next.x + (s.x - originBox.x) * scaleX,
        y: next.y + (s.y - originBox.y) * scaleY,
        width: Math.max(1, s.width * scaleX),
        height: Math.max(1, s.height * scaleY),
      }
      if (s.points) (patch as { points?: Point[] }).points = s.points.map((p) => ({ x: p.x * scaleX, y: p.y * scaleY }))
      return { id, patch }
    })
    scene.updateElements(updates)
  }

  pointerUp(_info: PointerInfo): void {
    const scene = useSceneStore.getState()
    const ui = useUiStore.getState()
    const drag = this.drag
    this.drag = null
    this.onMarqueeChange?.(null)
    this.onSnapGuidesChange?.([])
    if (!drag) return

    const historyModes: DragMode[] = ['move', 'resize', 'rotate', 'draw-shape', 'draw-line', 'draw-freehand', 'erase']
    if (historyModes.includes(drag.mode) && !drag.moved) {
      // Pure click with no change: nothing meaningful happened, drop the speculative history entry.
      if (drag.mode === 'draw-shape' || drag.mode === 'draw-line') {
        const id = drag.draftId!
        scene.updateElement(id, { width: 100, height: drag.mode === 'draw-line' ? 1 : 100 })
        if (drag.mode === 'draw-line') scene.updateElement(id, { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }] } as Partial<SketchElement>)
      } else if (drag.mode === 'draw-freehand') {
        scene.removeElements([drag.draftId!])
        scene.cancelHistoryEntry()
      } else if (drag.mode === 'erase') {
        scene.cancelHistoryEntry()
      } else {
        scene.cancelHistoryEntry()
      }
    } else if (historyModes.includes(drag.mode) && drag.mode !== 'erase') {
      // No-op: history entry already captured at drag start, mutation already applied.
    }

    if (drag.mode === 'draw-line') this.bindLinearEndpoints(drag.draftId!)
    if (drag.mode === 'draw-shape') this.captureFrameChildren(drag.draftId!)

    if (drag.mode === 'draw-shape' || drag.mode === 'draw-line' || drag.mode === 'draw-freehand') {
      if (!ui.toolLocked) ui.setActiveTool('selection')
    }
  }

  /** After a line/arrow is finished, snap each endpoint that landed on a shape to that shape and
   * remember the binding so the endpoint follows the shape when it later moves or resizes. */
  private bindLinearEndpoints(elementId: string): void {
    const scene = useSceneStore.getState()
    const el = scene.elements[elementId]
    if (!el || (el.type !== 'line' && el.type !== 'arrow') || el.points.length < 2) return

    const startAbs = { x: el.x + el.points[0].x, y: el.y + el.points[0].y }
    const endAbs = { x: el.x + el.points[el.points.length - 1].x, y: el.y + el.points[el.points.length - 1].y }
    const startShape = findBindableShapeAt(scene.elements, scene.elementOrder, startAbs, elementId)
    const endShape = findBindableShapeAt(scene.elements, scene.elementOrder, endAbs, elementId)
    if (!startShape && !endShape) return

    const patch: Partial<SketchElement> = {}
    if (startShape) (patch as { startBinding?: unknown }).startBinding = createBindingForPoint(startShape, startAbs)
    if (endShape) (patch as { endBinding?: unknown }).endBinding = createBindingForPoint(endShape, endAbs)
    scene.updateElement(elementId, patch)
  }

  /** After a frame is drawn, any existing element fully inside its final bounds becomes a member
   * (`frameId` set) — moving the frame afterward moves its members along with it (see the `'move'`
   * case in `pointerMove`). Membership is only assigned here, once, at creation time; there is no
   * later re-evaluation as elements are dragged in or out of an existing frame (see
   * technical-decisions.md for why that's a deliberate scope line, not an oversight). */
  private captureFrameChildren(frameId: string): void {
    const scene = useSceneStore.getState()
    const frame = scene.elements[frameId]
    if (!frame || frame.type !== 'frame') return
    const frameBounds = rotatedElementBounds(frame)
    const updates: Array<{ id: string; patch: Partial<SketchElement> }> = []
    for (const el of Object.values(scene.elements)) {
      if (el.id === frameId || el.type === 'frame' || el.frameId === frameId) continue
      const b = rotatedElementBounds(el)
      const fullyInside = b.minX >= frameBounds.minX && b.maxX <= frameBounds.maxX && b.minY >= frameBounds.minY && b.maxY <= frameBounds.maxY
      if (fullyInside) updates.push({ id: el.id, patch: { frameId } })
    }
    if (updates.length > 0) scene.updateElements(updates)
  }

  /** Keep arrow/line endpoints bound to `movedShapeIds` glued to those shapes after a move/resize. */
  private syncBoundArrows(movedShapeIds: ReadonlySet<string>): void {
    const scene = useSceneStore.getState()
    const updates = computeBoundArrowUpdates(scene.elements, movedShapeIds)
    if (updates.length > 0) scene.updateElements(updates)
  }

  cancelActiveDraft(): void {
    const drag = this.drag
    if (!drag) return
    if (drag.draftId) {
      useSceneStore.getState().removeElements([drag.draftId])
      useSceneStore.getState().cancelHistoryEntry()
    }
    this.drag = null
    this.onMarqueeChange?.(null)
  }

  doubleClick(info: PointerInfo): void {
    const scene = useSceneStore.getState()
    const ui = useUiStore.getState()
    const hit = this.topHitAt(info.scenePoint)

    if (hit && hit.type === 'text') {
      scene.beginHistoryEntry()
      scene.setSelectedIds([hit.id])
      scene.setEditingTextId(hit.id)
      return
    }

    if (hit && (hit.type === 'rectangle' || hit.type === 'ellipse' || hit.type === 'diamond')) {
      const existingLabel = Object.values(scene.elements).find((e) => e.type === 'text' && e.containerId === hit.id)
      if (existingLabel) {
        scene.beginHistoryEntry()
        scene.setSelectedIds([existingLabel.id])
        scene.setEditingTextId(existingLabel.id)
        return
      }
      scene.beginHistoryEntry()
      const label = createText(hit.x + hit.width * 0.1, hit.y + hit.height * 0.5 - ui.style.fontSize * 0.6, { ...ui.style, textAlign: 'center' }, '', hit.id)
      label.width = hit.width * 0.8
      label.height = ui.style.fontSize * 1.25
      label.verticalAlign = 'middle'
      scene.addElement(label)
      scene.setSelectedIds([label.id])
      scene.setEditingTextId(label.id)
      return
    }

    if (!hit) {
      scene.beginHistoryEntry()
      const el = createText(info.scenePoint.x, info.scenePoint.y, ui.style)
      el.width = 120
      el.height = ui.style.fontSize * 1.25
      scene.addElement(el)
      scene.setSelectedIds([el.id])
      scene.setEditingTextId(el.id)
    }
  }

  /** `includeLocked` is for the right-click context menu: a locked element must still be
   * right-clickable (to offer "Unlock") even though ordinary left-click selection skips it. */
  hitTestForCursor(point: Point, includeLocked = false): SketchElement | null {
    return this.topHitAt(point, includeLocked)
  }

  /** CSS cursor hint for the selection tool: resize/rotate handle under the pointer, grab for a movable
   * element, or null to let the caller fall back to the default pointer. */
  getCursorHint(point: Point): string | null {
    if (this.drag) return null
    const scene = useSceneStore.getState()
    const selected = scene.getSelectedElements()
    if (selected.length === 0) return this.topHitAt(point) ? 'move' : null

    const bounds = selected.length === 1
      ? { minX: selected[0].x, minY: selected[0].y, maxX: selected[0].x + selected[0].width, maxY: selected[0].y + selected[0].height }
      : mergeBounds(selected.map((el) => rotatedElementBounds(el)))
    const angle = selected.length === 1 ? selected[0].angle : 0
    const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
    const localPoint = angle === 0 ? point : rotatePoint(point, center, -angle)
    const zoom = useUiStore.getState().viewport.zoom
    const handle = findHandleAt(localPoint, bounds, 0, handleHitRadius(zoom), handleRotationOffset(zoom))
    if (handle === 'rotation') return 'grab'
    if (handle === 'n' || handle === 's') return 'ns-resize'
    if (handle === 'e' || handle === 'w') return 'ew-resize'
    if (handle === 'ne' || handle === 'sw') return 'nesw-resize'
    if (handle === 'nw' || handle === 'se') return 'nwse-resize'
    return this.topHitAt(point) ? 'move' : null
  }
}

export const hitTestElementAt = hitTestElement
