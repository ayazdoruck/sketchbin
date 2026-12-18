import { create } from 'zustand'
import type { ElementMap, SketchElement } from '../types/elements'
import { HistoryManager } from '../engine/history/historyManager'

interface SceneSnapshot {
  elements: ElementMap
  elementOrder: string[]
}

const cloneSnapshot = (s: SceneSnapshot): SceneSnapshot => structuredClone(s)

const history = new HistoryManager<SceneSnapshot>(100)

interface SceneState {
  elements: ElementMap
  elementOrder: string[]
  selectedIds: string[]
  editingTextId: string | null
  /** 'transparent' means "use the current theme's default canvas color" (see sceneRenderer.ts) —
   * otherwise a literal CSS color the user picked via the app menu's "Canvas background" control.
   * Saved/exported with the drawing, like Excalidraw's own canvas background; deliberately *not*
   * part of undo/redo history, same as viewport pan/zoom — it's a document setting, not an edit. */
  canvasBackgroundColor: string
  version: number

  getSelectedElements: () => SketchElement[]
  getElement: (id: string) => SketchElement | undefined

  addElement: (el: SketchElement) => void
  addElements: (els: SketchElement[]) => void
  updateElement: (id: string, patch: Partial<SketchElement>) => void
  updateElements: (updates: Array<{ id: string; patch: Partial<SketchElement> }>) => void
  removeElements: (ids: string[]) => void
  replaceScene: (elements: ElementMap, elementOrder: string[], canvasBackgroundColor?: string) => void
  setCanvasBackgroundColor: (color: string) => void

  setSelectedIds: (ids: string[]) => void
  toggleSelected: (id: string, additive: boolean) => void
  clearSelection: () => void
  setEditingTextId: (id: string | null) => void

  bringToFront: (ids: string[]) => void
  sendToBack: (ids: string[]) => void
  bringForward: (ids: string[]) => void
  sendBackward: (ids: string[]) => void

  groupSelected: () => void
  ungroupSelected: () => void

  beginHistoryEntry: () => void
  cancelHistoryEntry: () => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

const reorder = (order: string[], ids: string[], place: 'front' | 'back' | 'forward' | 'backward'): string[] => {
  const idSet = new Set(ids)
  const selected = order.filter((id) => idSet.has(id))
  const rest = order.filter((id) => !idSet.has(id))

  if (place === 'front') return [...rest, ...selected]
  if (place === 'back') return [...selected, ...rest]

  const next = [...order]
  if (place === 'forward') {
    for (let i = next.length - 2; i >= 0; i--) {
      if (idSet.has(next[i]) && !idSet.has(next[i + 1])) {
        ;[next[i], next[i + 1]] = [next[i + 1], next[i]]
      }
    }
  } else {
    for (let i = 1; i < next.length; i++) {
      if (idSet.has(next[i]) && !idSet.has(next[i - 1])) {
        ;[next[i], next[i - 1]] = [next[i - 1], next[i]]
      }
    }
  }
  return next
}

export const useSceneStore = create<SceneState>((set, get) => ({
  elements: {},
  elementOrder: [],
  selectedIds: [],
  editingTextId: null,
  canvasBackgroundColor: 'transparent',
  version: 0,

  getSelectedElements: () => {
    const { elements, selectedIds } = get()
    return selectedIds.map((id) => elements[id]).filter((el): el is SketchElement => Boolean(el))
  },
  getElement: (id) => get().elements[id],

  addElement: (el) =>
    set((s) => ({
      elements: { ...s.elements, [el.id]: el },
      elementOrder: [...s.elementOrder, el.id],
      version: s.version + 1,
    })),

  addElements: (els) =>
    set((s) => {
      const elements = { ...s.elements }
      for (const el of els) elements[el.id] = el
      return { elements, elementOrder: [...s.elementOrder, ...els.map((e) => e.id)], version: s.version + 1 }
    }),

  updateElement: (id, patch) =>
    set((s) => {
      const existing = s.elements[id]
      if (!existing) return s
      return {
        elements: { ...s.elements, [id]: { ...existing, ...patch, version: existing.version + 1 } as SketchElement },
        version: s.version + 1,
      }
    }),

  updateElements: (updates) =>
    set((s) => {
      const elements = { ...s.elements }
      for (const { id, patch } of updates) {
        const existing = elements[id]
        if (!existing) continue
        elements[id] = { ...existing, ...patch, version: existing.version + 1 } as SketchElement
      }
      return { elements, version: s.version + 1 }
    }),

  removeElements: (ids) =>
    set((s) => {
      const idSet = new Set(ids)
      const elements = { ...s.elements }
      for (const id of ids) delete elements[id]
      // Deleting a frame un-parents its members rather than deleting them too — the least
      // surprising behavior, matching how ungrouping never deletes anything either.
      for (const el of Object.values(elements)) {
        if (el.frameId && idSet.has(el.frameId)) elements[el.id] = { ...el, frameId: null, version: el.version + 1 }
      }
      return {
        elements,
        elementOrder: s.elementOrder.filter((id) => !idSet.has(id)),
        selectedIds: s.selectedIds.filter((id) => !idSet.has(id)),
        version: s.version + 1,
      }
    }),

  replaceScene: (elements, elementOrder, canvasBackgroundColor) => {
    history.clear()
    set((s) => ({
      elements,
      elementOrder,
      selectedIds: [],
      editingTextId: null,
      canvasBackgroundColor: canvasBackgroundColor ?? 'transparent',
      version: s.version + 1,
    }))
  },
  setCanvasBackgroundColor: (color) => set({ canvasBackgroundColor: color }),

  setSelectedIds: (ids) => set({ selectedIds: [...new Set(ids)] }),
  toggleSelected: (id, additive) =>
    set((s) => {
      if (!additive) return { selectedIds: s.selectedIds.includes(id) ? s.selectedIds : [id] }
      const has = s.selectedIds.includes(id)
      return { selectedIds: has ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id] }
    }),
  clearSelection: () => set({ selectedIds: [] }),
  setEditingTextId: (id) => set({ editingTextId: id }),

  bringToFront: (ids) => set((s) => ({ elementOrder: reorder(s.elementOrder, ids, 'front'), version: s.version + 1 })),
  sendToBack: (ids) => set((s) => ({ elementOrder: reorder(s.elementOrder, ids, 'back'), version: s.version + 1 })),
  bringForward: (ids) =>
    set((s) => ({ elementOrder: reorder(s.elementOrder, ids, 'forward'), version: s.version + 1 })),
  sendBackward: (ids) =>
    set((s) => ({ elementOrder: reorder(s.elementOrder, ids, 'backward'), version: s.version + 1 })),

  groupSelected: () =>
    set((s) => {
      if (s.selectedIds.length < 2) return s
      const groupId = crypto.randomUUID()
      const elements = { ...s.elements }
      for (const id of s.selectedIds) {
        const el = elements[id]
        if (el) elements[id] = { ...el, groupIds: [...el.groupIds, groupId], version: el.version + 1 }
      }
      return { elements, version: s.version + 1 }
    }),

  ungroupSelected: () =>
    set((s) => {
      const elements = { ...s.elements }
      for (const id of s.selectedIds) {
        const el = elements[id]
        if (el && el.groupIds.length > 0) {
          elements[id] = { ...el, groupIds: el.groupIds.slice(0, -1), version: el.version + 1 }
        }
      }
      return { elements, version: s.version + 1 }
    }),

  beginHistoryEntry: () => {
    const { elements, elementOrder } = get()
    history.push(cloneSnapshot({ elements, elementOrder }))
  },
  cancelHistoryEntry: () => history.cancelLast(),

  undo: () => {
    const current = cloneSnapshot({ elements: get().elements, elementOrder: get().elementOrder })
    const previous = history.undo(current)
    if (previous) set((s) => ({ ...previous, selectedIds: [], version: s.version + 1 }))
  },
  redo: () => {
    const current = cloneSnapshot({ elements: get().elements, elementOrder: get().elementOrder })
    const next = history.redo(current)
    if (next) set((s) => ({ ...next, selectedIds: [], version: s.version + 1 }))
  },
  canUndo: () => history.canUndo,
  canRedo: () => history.canRedo,
}))

/** Ids of every element whose `frameId` matches one of `frameIds` — used only to decide which
 * elements should move along with a dragged frame, never to expand `selectedIds` itself (a frame's
 * members don't show their own selection outline when the frame is selected, only the frame does). */
export const frameChildrenIds = (elements: ElementMap, frameIds: string[]): string[] => {
  if (frameIds.length === 0) return []
  const frameIdSet = new Set(frameIds)
  return Object.values(elements)
    .filter((el) => el.frameId && frameIdSet.has(el.frameId))
    .map((el) => el.id)
}

/** Expand a selection to include every element sharing a group with any already-selected element. */
export const expandSelectionToGroups = (elements: ElementMap, ids: string[]): string[] => {
  const groupIds = new Set<string>()
  for (const id of ids) {
    const el = elements[id]
    if (el) for (const g of el.groupIds) groupIds.add(g)
  }
  if (groupIds.size === 0) return ids
  const result = new Set(ids)
  for (const el of Object.values(elements)) {
    if (el.groupIds.some((g) => groupIds.has(g))) result.add(el.id)
  }
  return [...result]
}
