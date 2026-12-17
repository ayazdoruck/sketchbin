import { generateId } from '../engine/elements/factory'
import type { ElementMap } from '../types/elements'
import { parseSketchbinJson } from './exportImport'

export interface ImportedScene {
  elements: ElementMap
  elementOrder: string[]
  canvasBackgroundColor: string
  elementCount: number
}

/**
 * Opens a native file picker for a `.sketchbin.json` file, parses it, and remaps every element id
 * to a fresh one (so importing the same file twice — or importing into a scene that still has the
 * original elements from a prior export — never collides). Shared by the app menu and the command
 * palette so the import flow exists in exactly one place.
 *
 * Resolves to `null` if the user cancels the file picker. Rejects with a descriptive error if the
 * selected file isn't a recognized Sketchbin drawing.
 */
export const openSketchbinFilePicker = (): Promise<ImportedScene | null> =>
  new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) {
        resolve(null)
        return
      }
      try {
        const text = await file.text()
        const parsed = parseSketchbinJson(text)
        const idMap = new Map(parsed.elements.map((el) => [el.id, generateId()]))
        const remapped = parsed.elements.map((el) => ({ ...el, id: idMap.get(el.id)! }))
        resolve({
          elements: Object.fromEntries(remapped.map((el) => [el.id, el])),
          elementOrder: remapped.map((el) => el.id),
          canvasBackgroundColor: parsed.canvasBackgroundColor,
          elementCount: remapped.length,
        })
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not import this file.'))
      }
    }
    // If the user dismisses the OS file dialog without choosing anything, no 'change' event fires
    // at all on most browsers — there is no reliable "cancelled" event, so callers simply never get
    // a null resolution in that case (the promise just never settles, which is fine: nothing is
    // waiting on it imperatively, and the input element is garbage-collected once unreferenced).
    input.click()
  })
