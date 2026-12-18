import { useSceneStore } from '../state/sceneStore'
import { useUiStore } from '../state/uiStore'
import { saveSceneToDb, loadSceneFromDb } from './db'
import { scheduleCloudPush } from './cloudSync'
import type { ElementMap } from '../types/elements'

const AUTOSAVE_DELAY_MS = 500

let timer: ReturnType<typeof setTimeout> | null = null
/** Guards against two overlapping writes if a save is still in flight when the next one fires. */
let saveInFlight: Promise<void> | null = null

export const startAutosave = (): (() => void) => {
  const persist = () => {
    const ui = useUiStore.getState()
    ui.setSaveStatus('saving')
    const { elements, elementOrder, canvasBackgroundColor } = useSceneStore.getState()
    const { viewport } = useUiStore.getState()

    const run = async () => {
      if (saveInFlight) await saveInFlight.catch(() => undefined)
      await saveSceneToDb({ elements, elementOrder, viewport, canvasBackgroundColor })
    }

    saveInFlight = run()
      .then(() => {
        useUiStore.getState().setSaveStatus('saved')
      })
      .catch((err: unknown) => {
        console.error('Sketchbin: failed to autosave scene', err)
        useUiStore.getState().setSaveStatus('error')
        useUiStore.getState().setStatusMessage('Autosave failed — your changes may not be preserved on reload.')
      })
      .finally(() => {
        saveInFlight = null
      })
  }

  const schedule = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(persist, AUTOSAVE_DELAY_MS)
  }

  // Only the fields that actually get persisted should trigger a save — a pure selection or
  // text-editing-focus change (also sceneStore state) would otherwise debounce a write that
  // writes back identical drawing content, which is wasted IndexedDB I/O.
  const unsubScene = useSceneStore.subscribe((state, prev) => {
    if (
      state.elements !== prev.elements ||
      state.elementOrder !== prev.elementOrder ||
      state.canvasBackgroundColor !== prev.canvasBackgroundColor
    ) {
      schedule()
      scheduleCloudPush()
    }
  })
  const unsubUi = useUiStore.subscribe((state, prev) => {
    if (state.viewport !== prev.viewport) {
      schedule()
      scheduleCloudPush()
    }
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
  useSceneStore.getState().replaceScene(persisted.elements as ElementMap, persisted.elementOrder, persisted.canvasBackgroundColor)
  useUiStore.getState().setViewport(persisted.viewport)
  return true
}
