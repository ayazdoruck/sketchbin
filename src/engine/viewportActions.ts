import { useUiStore } from '../state/uiStore'
import { useSceneStore } from '../state/sceneStore'
import { getCanvasSize } from '../state/canvasSize'
import { fitViewportToBounds, MAX_ZOOM, MIN_ZOOM } from './geometry/viewport'
import { sceneContentBounds } from '../persistence/exportImport'

/** Zoom in/out around the center of the current canvas viewport (used by keyboard shortcuts and the
 * zoom control, which both want "zoom toward the middle of what's visible" rather than a fixed point). */
export const zoomByFactor = (factor: number): void => {
  const ui = useUiStore.getState()
  const { width, height } = getCanvasSize()
  const pivot = { x: width / 2, y: height / 2 }
  const scenePivot = { x: pivot.x / ui.viewport.zoom - ui.viewport.scrollX, y: pivot.y / ui.viewport.zoom - ui.viewport.scrollY }
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, ui.viewport.zoom * factor))
  ui.setViewport({ zoom, scrollX: pivot.x / zoom - scenePivot.x, scrollY: pivot.y / zoom - scenePivot.y })
}

export const resetZoomTo100 = (): void => {
  const ui = useUiStore.getState()
  zoomByFactor(1 / ui.viewport.zoom)
}

export const fitToScreen = (): void => {
  const scene = useSceneStore.getState()
  if (scene.elementOrder.length === 0) return
  const bounds = sceneContentBounds(scene.elements, scene.elementOrder)
  const { width, height } = getCanvasSize()
  useUiStore.getState().setViewport(fitViewportToBounds(bounds, width, height))
}
