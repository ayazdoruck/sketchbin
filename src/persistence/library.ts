import { generateId } from '../engine/elements/factory'
import { boundsCenter, elementBounds, mergeBounds } from '../engine/geometry/bounds'
import { screenToScene } from '../engine/geometry/viewport'
import { getCanvasSize } from '../state/canvasSize'
import { useSceneStore } from '../state/sceneStore'
import { useUiStore } from '../state/uiStore'
import type { SketchElement } from '../types/elements'
import { deleteLibraryItem, loadLibraryItems, saveLibraryItem, type LibraryItem } from './db'

export const listLibraryItems = loadLibraryItems
export const removeLibraryItem = deleteLibraryItem

/** Saves a copy of `elements` as a new library item, positions normalized relative to the
 * selection's own top-left corner — the same convention `engine/templates/templates.ts` uses, so
 * `insertLibraryItem` can re-offset them to wherever makes sense regardless of where they
 * originally lived on the canvas they were saved from. */
export const saveSelectionToLibrary = async (name: string, elements: SketchElement[]): Promise<void> => {
  if (elements.length === 0) return
  const bounds = mergeBounds(elements.map(elementBounds))
  const normalized = elements.map((el) => ({ ...el, x: el.x - bounds.minX, y: el.y - bounds.minY }))
  await saveLibraryItem({
    id: generateId(),
    name,
    elements: normalized as unknown as Record<string, unknown>[],
    elementOrder: normalized.map((el) => el.id),
  })
}

/** Prompts for a name (a native `window.prompt`, not a custom dialog — the one-off text input
 * didn't justify a whole new modal component when the Library dialog itself already covers
 * viewing/inserting/deleting) and saves the selection if the user didn't cancel or leave it blank. */
export const saveSelectionToLibraryInteractive = async (elements: SketchElement[]): Promise<void> => {
  if (elements.length === 0) return
  const name = window.prompt('Name this library item:', '')?.trim()
  if (!name) return
  await saveSelectionToLibrary(name, elements)
}

/** Inserts a library item into the current drawing — additive, centered on whatever's currently
 * visible, selected afterward. Mirrors `engine/templates/insertTemplate.ts` closely; the one
 * difference is remapping `frameId` references (a saved frame + its members should still be linked
 * to each other after getting fresh ids) — not available to templates since their builders already
 * hand out fresh ids directly. Arrow bindings and text-container links are *not* remapped: a saved
 * group containing a bound arrow will insert with that binding silently dropped (the arrow keeps its
 * shape but is no longer glued to anything) rather than risk a stale reference — a known, narrow
 * limitation rather than an attempt to solve every reference type library items could ever contain. */
export const insertLibraryItem = (item: LibraryItem): void => {
  const scene = useSceneStore.getState()
  const ui = useUiStore.getState()
  const elements = item.elements as unknown as SketchElement[]
  const idMap = new Map(elements.map((el) => [el.id, generateId()]))
  const remapped = elements.map((el) => ({
    ...el,
    id: idMap.get(el.id)!,
    frameId: el.frameId ? (idMap.get(el.frameId) ?? null) : null,
  }))

  const { width, height } = getCanvasSize()
  const viewCenter = screenToScene({ x: width / 2, y: height / 2 }, ui.viewport)
  const itemCenter = boundsCenter(mergeBounds(remapped.map(elementBounds)))
  const dx = viewCenter.x - itemCenter.x
  const dy = viewCenter.y - itemCenter.y
  const offsetElements = remapped.map((el) => ({ ...el, x: el.x + dx, y: el.y + dy }))

  scene.beginHistoryEntry()
  scene.addElements(offsetElements)
  scene.setSelectedIds(offsetElements.map((el) => el.id))
}
