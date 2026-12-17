import { useSceneStore } from '../state/sceneStore'
import { useUiStore } from '../state/uiStore'
import { saveSceneToDb, loadSceneFromDb } from './db'
import type { ElementMap } from '../types/elements'

const AUTOSAVE_DELAY_MS = 500

let timer: ReturnType<typeof setTimeout> | null = null

export const startAutosave = (): (() => void) => {
  const persist = () => {
    const { elements, elementOrder } = useSceneStore.getState()
    const { viewport } = useUiStore.getState()
    saveSceneToDb({ elements, elementOrder, viewport }).catch((err) => {
      console.error('Sketchbin: failed to autosave scene', err)
      useUiStore.getState().setStatusMessage('Autosave failed — your changes may not be preserved on reload.')
    })
  }

  const schedule = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(persist, AUTOSAVE_DELAY_MS)
  }

  const unsubScene = useSceneStore.subscribe(schedule)
  const unsubUi = useUiStore.subscribe((state, prev) => {
    if (state.viewport !== prev.viewport) schedule()
  })

  return () => {
    unsubScene()
    unsubUi()
    if (timer) clearTimeout(timer)
  }
}

export const restoreSceneFromDb = async (): Promise<boolean> => {
  const persisted = await loadSceneFromDb()
  if (!persisted) return false
  useSceneStore.getState().replaceScene(persisted.elements as ElementMap, persisted.elementOrder)
  useUiStore.getState().setViewport(persisted.viewport)
  return true
}
