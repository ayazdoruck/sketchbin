import { useSceneStore } from '../../state/sceneStore'
import { INK_FOR_THEME, useUiStore } from '../../state/uiStore'
import { getCanvasSize } from '../../state/canvasSize'
import { boundsCenter, elementBounds, mergeBounds } from '../geometry/bounds'
import { screenToScene } from '../geometry/viewport'
import type { Template } from './templates'

/**
 * Inserts a template's elements into the current drawing — additive, never a destructive "replace
 * the canvas" action, since Sketchbin has no per-document undo-the-whole-thing concept beyond the
 * single Clear Canvas action the user already explicitly confirms. Offsets the template so it's
 * centered in whatever part of the canvas is currently visible, rather than wherever its builder
 * happened to lay it out around `(0, 0)` (which could easily be off-screen at the user's current
 * pan/zoom), and selects the inserted elements so the user can immediately drag the whole thing
 * into place.
 */
export const insertTemplate = (template: Template): void => {
  const scene = useSceneStore.getState()
  const ui = useUiStore.getState()
  const elements = template.build(INK_FOR_THEME[ui.theme])

  const { width, height } = getCanvasSize()
  const viewCenter = screenToScene({ x: width / 2, y: height / 2 }, ui.viewport)
  const templateCenter = boundsCenter(mergeBounds(elements.map(elementBounds)))
  const dx = viewCenter.x - templateCenter.x
  const dy = viewCenter.y - templateCenter.y
  const offsetElements = elements.map((el) => ({ ...el, x: el.x + dx, y: el.y + dy }))

  scene.beginHistoryEntry()
  scene.addElements(offsetElements)
  scene.setSelectedIds(offsetElements.map((el) => el.id))
}
