import type { SketchElement } from '../types/elements'
import { duplicateElement, generateId } from '../engine/elements/factory'

/** Internal clipboard — survives within the tab; system clipboard text is used as a best-effort fallback
 * for cross-tab/cross-window paste when it contains a Sketchbin JSON payload. */
let internalClipboard: SketchElement[] = []

const MIME_MARKER = 'sketchbin/clipboard'

export const copyToClipboard = async (elements: SketchElement[]): Promise<void> => {
  internalClipboard = elements.map((el) => structuredClone(el))
  const payload = JSON.stringify({ marker: MIME_MARKER, elements })
  try {
    await navigator.clipboard.writeText(payload)
  } catch {
    // Clipboard API unavailable or blocked (permissions, insecure context) — internal clipboard still works.
  }
}

const remapIds = (elements: SketchElement[]): SketchElement[] => {
  const idMap = new Map<string, string>()
  for (const el of elements) idMap.set(el.id, generateId())
  return elements.map((el) => ({
    ...el,
    id: idMap.get(el.id)!,
    containerId: 'containerId' in el && el.containerId ? (idMap.get(el.containerId) ?? el.containerId) : ('containerId' in el ? el.containerId : undefined),
  })) as SketchElement[]
}

export const readClipboardElements = async (offset = { x: 10, y: 10 }): Promise<SketchElement[]> => {
  try {
    const text = await navigator.clipboard.readText()
    const parsed = JSON.parse(text) as { marker?: string; elements?: SketchElement[] }
    if (parsed.marker === MIME_MARKER && Array.isArray(parsed.elements)) {
      return remapIds(parsed.elements).map((el) => duplicateElement(el, { x: 0, y: 0 }))
    }
  } catch {
    // Not JSON, clipboard permission denied, or empty — fall back to the in-memory clipboard below.
  }
  if (internalClipboard.length === 0) return []
  return remapIds(internalClipboard).map((el) => duplicateElement(el, offset))
}

export const hasInternalClipboard = (): boolean => internalClipboard.length > 0
