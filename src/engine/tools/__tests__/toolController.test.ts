import { beforeEach, describe, expect, it } from 'vitest'
import { ToolController } from '../toolController'
import { useSceneStore } from '../../../state/sceneStore'
import { useUiStore } from '../../../state/uiStore'
import type { Point } from '../../../types/elements'

/**
 * Regression coverage for the handle hit-testing bug: the rotation handle (and, less severely, the
 * resize handles) were hit-tested using screen-space constants that were never divided by zoom, while
 * the selection overlay *drew* them correctly scaled. At zoom 1 the error was exactly zero, which is
 * why manual testing at the default zoom never caught it — every one of these tests deliberately runs
 * at a non-1 zoom (and non-zero scroll, to also exercise the scene/screen coordinate conversion).
 */

const resetStores = () => {
  useSceneStore.getState().replaceScene({}, [])
  useUiStore.getState().setViewport({ scrollX: 0, scrollY: 0, zoom: 1 })
  useUiStore.getState().setActiveTool('selection')
  useUiStore.getState().setToolLocked(false)
}

const toScene = (point: Point): Point => {
  const vp = useUiStore.getState().viewport
  return { x: point.x / vp.zoom - vp.scrollX, y: point.y / vp.zoom - vp.scrollY }
}

const drawRectangle = (controller: ToolController, from: Point, to: Point) => {
  useUiStore.getState().setActiveTool('rectangle')
  controller.pointerDown({ scenePoint: toScene(from), shiftKey: false, altKey: false })
  controller.pointerMove({ scenePoint: toScene(to), shiftKey: false, altKey: false })
  controller.pointerUp({ scenePoint: toScene(to), shiftKey: false, altKey: false })
  return Object.values(useSceneStore.getState().elements)[0]
}

describe('ToolController — rectangle drawing in every drag direction', () => {
  beforeEach(resetStores)

  it('draws correctly from top-left to bottom-right', () => {
    const el = drawRectangle(new ToolController(), { x: 100, y: 100 }, { x: 250, y: 200 })
    expect(el).toMatchObject({ x: 100, y: 100, width: 150, height: 100 })
  })

  it('draws correctly when reversed (bottom-right to top-left)', () => {
    const el = drawRectangle(new ToolController(), { x: 250, y: 200 }, { x: 100, y: 100 })
    expect(el).toMatchObject({ x: 100, y: 100, width: 150, height: 100 })
  })

  it('draws correctly with only the x axis reversed', () => {
    const el = drawRectangle(new ToolController(), { x: 250, y: 100 }, { x: 100, y: 200 })
    expect(el).toMatchObject({ x: 100, y: 100, width: 150, height: 100 })
  })

  it('draws correctly with only the y axis reversed', () => {
    const el = drawRectangle(new ToolController(), { x: 100, y: 200 }, { x: 250, y: 100 })
    expect(el).toMatchObject({ x: 100, y: 100, width: 150, height: 100 })
  })

  it('creates a default-sized shape for a zero-size click (no drag)', () => {
    const el = drawRectangle(new ToolController(), { x: 300, y: 300 }, { x: 300, y: 300 })
    expect(el.x).toBe(300)
    expect(el.y).toBe(300)
    expect(el.width).toBeGreaterThan(0)
    expect(el.height).toBeGreaterThan(0)
  })

  it('produces identical geometry regardless of drag direction, at a non-1 zoom with scroll offset', () => {
    useUiStore.getState().setViewport({ scrollX: 73.4, scrollY: -41.2, zoom: 2.37 })
    const corners: [Point, Point][] = [
      [{ x: 400, y: 350 }, { x: 150, y: 120 }],
      [{ x: 150, y: 120 }, { x: 400, y: 350 }],
      [{ x: 400, y: 120 }, { x: 150, y: 350 }],
      [{ x: 150, y: 350 }, { x: 400, y: 120 }],
    ]
    const geometries = corners.map(([from, to]) => {
      useSceneStore.getState().replaceScene({}, [])
      const el = drawRectangle(new ToolController(), from, to)
      return { x: el.x, y: el.y, width: el.width, height: el.height }
    })
    for (const g of geometries.slice(1)) {
      expect(g.x).toBeCloseTo(geometries[0].x)
      expect(g.y).toBeCloseTo(geometries[0].y)
      expect(g.width).toBeCloseTo(geometries[0].width)
      expect(g.height).toBeCloseTo(geometries[0].height)
    }
  })

  it('supports negative scene coordinates (dragging past the viewport origin)', () => {
    useUiStore.getState().setViewport({ scrollX: 73.4, scrollY: -41.2, zoom: 2.37 })
    const el = drawRectangle(new ToolController(), { x: 400, y: 350 }, { x: 150, y: 120 })
    expect(el.x).toBeLessThan(0)
  })
})

describe('ToolController — selection handle hit-testing at non-default zoom (regression)', () => {
  beforeEach(resetStores)

  const selectAndGrabRotationHandle = (zoom: number, scrollX = 0, scrollY = 0) => {
    useUiStore.getState().setViewport({ scrollX: 0, scrollY: 0, zoom: 1 })
    const controller = new ToolController()
    const el = drawRectangle(controller, { x: 100, y: 100 }, { x: 250, y: 200 })
    useUiStore.getState().setViewport({ scrollX, scrollY, zoom })

    const vp = useUiStore.getState().viewport
    const toScreen = (p: Point): Point => ({ x: (p.x + vp.scrollX) * vp.zoom, y: (p.y + vp.scrollY) * vp.zoom })
    // This is exactly how sceneRenderer draws the rotation handle: ROTATION_HANDLE_OFFSET / zoom above
    // the top edge, in scene units, then converted to screen space.
    const cx = el.x + el.width / 2
    const rotationOffsetSceneUnits = 30 / zoom
    const handleScenePoint = { x: cx, y: el.y - rotationOffsetSceneUnits }
    const handleScreenPoint = toScreen(handleScenePoint)
    const centerScene = { x: cx, y: el.y + el.height / 2 }
    const radius = Math.hypot(handleScenePoint.x - centerScene.x, handleScenePoint.y - centerScene.y)
    const targetScreenPoint = toScreen({ x: centerScene.x + radius, y: centerScene.y })

    controller.pointerDown({ scenePoint: toScene(handleScreenPoint), shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: toScene(targetScreenPoint), shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: toScene(targetScreenPoint), shiftKey: false, altKey: false })

    return Object.values(useSceneStore.getState().elements)[0]
  }

  it('grabs the rotation handle correctly at zoom = 1 (baseline)', () => {
    const el = selectAndGrabRotationHandle(1)
    expect(el.angle * (180 / Math.PI)).toBeCloseTo(90, 0)
  })

  it('grabs the rotation handle correctly when zoomed in (zoom = 2.37)', () => {
    const el = selectAndGrabRotationHandle(2.37, 73.4, -41.2)
    expect(el.angle * (180 / Math.PI)).toBeCloseTo(90, 0)
  })

  it('grabs the rotation handle correctly when zoomed out (zoom = 0.35)', () => {
    const el = selectAndGrabRotationHandle(0.35)
    expect(el.angle * (180 / Math.PI)).toBeCloseTo(90, 0)
  })

  it('resizes correctly via a corner handle at a non-1 zoom', () => {
    useUiStore.getState().setViewport({ scrollX: 0, scrollY: 0, zoom: 1 })
    const controller = new ToolController()
    const el = drawRectangle(controller, { x: 100, y: 100 }, { x: 250, y: 200 })
    useUiStore.getState().setViewport({ scrollX: 0, scrollY: 0, zoom: 1.6 })

    const vp = useUiStore.getState().viewport
    const toScreen = (p: Point): Point => ({ x: (p.x + vp.scrollX) * vp.zoom, y: (p.y + vp.scrollY) * vp.zoom })
    const seScene = { x: el.x + el.width, y: el.y + el.height }
    const targetScene = { x: seScene.x + 30, y: seScene.y + 20 }

    controller.pointerDown({ scenePoint: toScene(toScreen(seScene)), shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: toScene(toScreen(targetScene)), shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: toScene(toScreen(targetScene)), shiftKey: false, altKey: false })

    const resized = Object.values(useSceneStore.getState().elements)[0]
    expect(resized.width).toBeCloseTo(el.width + 30)
    expect(resized.height).toBeCloseTo(el.height + 20)
  })
})

describe('ToolController — other shape tools in reverse-drag directions', () => {
  beforeEach(resetStores)

  const draw = (tool: 'diamond' | 'ellipse' | 'line' | 'arrow', from: Point, to: Point) => {
    useUiStore.getState().setActiveTool(tool)
    const controller = new ToolController()
    controller.pointerDown({ scenePoint: from, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: to, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: to, shiftKey: false, altKey: false })
    return Object.values(useSceneStore.getState().elements)[0]
  }

  it('diamond: reverse drag produces the same bounding box as forward drag', () => {
    const forward = draw('diamond', { x: 150, y: 120 }, { x: 300, y: 250 })
    useSceneStore.getState().replaceScene({}, [])
    const reverse = draw('diamond', { x: 300, y: 250 }, { x: 150, y: 120 })
    expect(reverse).toMatchObject({ x: forward.x, y: forward.y, width: forward.width, height: forward.height })
  })

  it('ellipse: reverse drag produces the same bounding box as forward drag', () => {
    const forward = draw('ellipse', { x: 150, y: 120 }, { x: 300, y: 250 })
    useSceneStore.getState().replaceScene({}, [])
    const reverse = draw('ellipse', { x: 300, y: 250 }, { x: 150, y: 120 })
    expect(reverse).toMatchObject({ x: forward.x, y: forward.y, width: forward.width, height: forward.height })
  })

  it('line: reverse drag produces the same bounding box', () => {
    const forward = draw('line', { x: 150, y: 120 }, { x: 300, y: 250 })
    useSceneStore.getState().replaceScene({}, [])
    const reverse = draw('line', { x: 300, y: 250 }, { x: 150, y: 120 })
    expect(reverse).toMatchObject({ x: forward.x, y: forward.y, width: forward.width, height: forward.height })
  })

  it('arrow: reverse drag produces the same bounding box', () => {
    const forward = draw('arrow', { x: 150, y: 120 }, { x: 300, y: 250 })
    useSceneStore.getState().replaceScene({}, [])
    const reverse = draw('arrow', { x: 300, y: 250 }, { x: 150, y: 120 })
    expect(reverse).toMatchObject({ x: forward.x, y: forward.y, width: forward.width, height: forward.height })
  })
})

describe('ToolController — frames', () => {
  beforeEach(resetStores)

  const drawFrame = (controller: ToolController, from: Point, to: Point) => {
    useUiStore.getState().setActiveTool('frame')
    controller.pointerDown({ scenePoint: from, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: to, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: to, shiftKey: false, altKey: false })
  }

  const byType = (type: string) => Object.values(useSceneStore.getState().elements).find((e) => e.type === type)!

  it('assigns frameId to an existing element fully inside the frame just drawn', () => {
    const controller = new ToolController()
    useUiStore.getState().setActiveTool('rectangle')
    controller.pointerDown({ scenePoint: { x: 110, y: 110 }, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: { x: 190, y: 190 }, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: { x: 190, y: 190 }, shiftKey: false, altKey: false })

    drawFrame(controller, { x: 100, y: 100 }, { x: 300, y: 300 })

    const rect = byType('rectangle')
    const frame = byType('frame')
    expect(rect.frameId).toBe(frame.id)
  })

  it('does not assign frameId to an element outside the frame', () => {
    const controller = new ToolController()
    useUiStore.getState().setActiveTool('rectangle')
    controller.pointerDown({ scenePoint: { x: 500, y: 500 }, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: { x: 560, y: 560 }, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: { x: 560, y: 560 }, shiftKey: false, altKey: false })

    drawFrame(controller, { x: 100, y: 100 }, { x: 300, y: 300 })

    expect(byType('rectangle').frameId).toBeNull()
  })

  it('moving a frame (clicked on its empty interior) moves its member along with it', () => {
    const controller = new ToolController()
    useUiStore.getState().setActiveTool('rectangle')
    controller.pointerDown({ scenePoint: { x: 110, y: 110 }, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: { x: 190, y: 190 }, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: { x: 190, y: 190 }, shiftKey: false, altKey: false })
    drawFrame(controller, { x: 100, y: 100 }, { x: 300, y: 300 })

    useUiStore.getState().setActiveTool('selection')
    // (250, 250) is inside the frame (100-300) but outside the rectangle member (110-190).
    controller.pointerDown({ scenePoint: { x: 250, y: 250 }, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: { x: 350, y: 350 }, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: { x: 350, y: 350 }, shiftKey: false, altKey: false })

    expect(byType('frame')).toMatchObject({ x: 200, y: 200 })
    expect(byType('rectangle')).toMatchObject({ x: 210, y: 210 })
    // The frame itself is selected (not its member) even though the member moved along with it.
    expect(useSceneStore.getState().selectedIds).toEqual([byType('frame').id])
  })

  it('deleting a frame un-parents its member instead of deleting it too', () => {
    const controller = new ToolController()
    useUiStore.getState().setActiveTool('rectangle')
    controller.pointerDown({ scenePoint: { x: 110, y: 110 }, shiftKey: false, altKey: false })
    controller.pointerMove({ scenePoint: { x: 190, y: 190 }, shiftKey: false, altKey: false })
    controller.pointerUp({ scenePoint: { x: 190, y: 190 }, shiftKey: false, altKey: false })
    drawFrame(controller, { x: 100, y: 100 }, { x: 300, y: 300 })

    const frameId = byType('frame').id
    useSceneStore.getState().removeElements([frameId])

    const rect = byType('rectangle')
    expect(rect).toBeTruthy()
    expect(rect.frameId).toBeNull()
    expect(useSceneStore.getState().elements[frameId]).toBeUndefined()
  })
})
