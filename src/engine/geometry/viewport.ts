import type { Point } from '../../types/elements'
import type { Viewport } from '../../state/uiStore'
import type { Bounds } from './bounds'

/** Convert a scene-space point to screen/canvas pixel coordinates. */
export const sceneToScreen = (p: Point, vp: Viewport): Point => ({
  x: (p.x + vp.scrollX) * vp.zoom,
  y: (p.y + vp.scrollY) * vp.zoom,
})

/** Convert a screen/canvas pixel coordinate back to scene space. */
export const screenToScene = (p: Point, vp: Viewport): Point => ({
  x: p.x / vp.zoom - vp.scrollX,
  y: p.y / vp.zoom - vp.scrollY,
})

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 5

/** Zoom in/out while keeping `pivotScreen` fixed on screen. */
export const zoomAtPoint = (vp: Viewport, nextZoom: number, pivotScreen: Point): Viewport => {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom))
  const scenePivot = screenToScene(pivotScreen, vp)
  const scrollX = pivotScreen.x / zoom - scenePivot.x
  const scrollY = pivotScreen.y / zoom - scenePivot.y
  return { scrollX, scrollY, zoom }
}

/** Compute a viewport that frames `bounds` within a canvas of `canvasWidth`x`canvasHeight`, with padding. */
export const fitViewportToBounds = (
  bounds: Bounds,
  canvasWidth: number,
  canvasHeight: number,
  padding = 64,
): Viewport => {
  const contentWidth = Math.max(1, bounds.maxX - bounds.minX)
  const contentHeight = Math.max(1, bounds.maxY - bounds.minY)
  const zoom = Math.min(
    MAX_ZOOM,
    Math.max(MIN_ZOOM, Math.min((canvasWidth - padding * 2) / contentWidth, (canvasHeight - padding * 2) / contentHeight)),
  )
  const centerX = (bounds.minX + bounds.maxX) / 2
  const centerY = (bounds.minY + bounds.maxY) / 2
  return {
    zoom,
    scrollX: canvasWidth / 2 / zoom - centerX,
    scrollY: canvasHeight / 2 / zoom - centerY,
  }
}
