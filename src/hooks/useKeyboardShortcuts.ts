import { useEffect } from 'react'
import { useSceneStore } from '../state/sceneStore'
import { useUiStore, type ToolType } from '../state/uiStore'
import { duplicateElement } from '../engine/elements/factory'
import { computeBoundArrowUpdates } from '../engine/elements/bindings'
import { copyToClipboard, readClipboardElements } from '../utils/clipboard'
import { fitToScreen, resetZoomTo100, zoomByFactor } from '../engine/viewportActions'

const TOOL_KEYS: Record<string, ToolType> = {
  v: 'selection',
  r: 'rectangle',
  d: 'diamond',
  g: 'triangle',
  o: 'ellipse',
  s: 'star',
  y: 'polygon',
  f: 'frame',
  n: 'sticky-note',
  a: 'arrow',
  l: 'line',
  p: 'draw',
  t: 'text',
  i: 'image',
  e: 'eraser',
  h: 'pan',
}

const isEditableTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)

/** Global keyboard shortcut handling. Lives outside the canvas so shortcuts work regardless of which
 * part of the app currently has focus, except while a text field (the inline text editor, a color
 * input, etc.) is active — those keys are left for the field itself. */
export const useKeyboardShortcuts = (): void => {
  useEffect(() => {
    const handlePaste = async () => {
      const scene = useSceneStore.getState()
      const copies = await readClipboardElements()
      if (copies.length === 0) return
      scene.beginHistoryEntry()
      scene.addElements(copies)
      scene.setSelectedIds(copies.map((c) => c.id))
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return

      const ui = useUiStore.getState()
      const scene = useSceneStore.getState()
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()

      if (!mod && !e.altKey && !e.shiftKey && TOOL_KEYS[key]) {
        ui.setActiveTool(TOOL_KEYS[key])
        return
      }

      if (e.key === 'Escape') {
        if (ui.commandPaletteOpen) ui.setCommandPaletteOpen(false)
        else if (ui.contextMenu) ui.setContextMenu(null)
        else if (ui.dialog) ui.setDialog(null)
        else scene.clearSelection()
        return
      }

      if (mod && key === 'k') {
        e.preventDefault()
        ui.setCommandPaletteOpen(!ui.commandPaletteOpen)
        return
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && scene.selectedIds.length > 0) {
        e.preventDefault()
        // Locked elements can end up selected (via the context menu's "Unlock" path) without the
        // user intending to delete them — skip them rather than deleting on a bare Delete keypress.
        const deletable = scene.selectedIds.filter((id) => !scene.elements[id]?.locked)
        if (deletable.length > 0) {
          scene.beginHistoryEntry()
          scene.removeElements(deletable)
        }
        return
      }

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault()
        scene.undo()
        return
      }
      if (mod && ((key === 'z' && e.shiftKey) || key === 'y')) {
        e.preventDefault()
        scene.redo()
        return
      }
      if (mod && key === 'a') {
        e.preventDefault()
        scene.setSelectedIds(Object.keys(scene.elements))
        return
      }
      if (mod && key === 'd') {
        e.preventDefault()
        if (scene.selectedIds.length > 0) {
          scene.beginHistoryEntry()
          const copies = scene.getSelectedElements().map((el) => duplicateElement(el))
          scene.addElements(copies)
          scene.setSelectedIds(copies.map((c) => c.id))
        }
        return
      }
      if (mod && key === 'c') {
        if (scene.selectedIds.length > 0) void copyToClipboard(scene.getSelectedElements())
        return
      }
      if (mod && key === 'x') {
        e.preventDefault()
        if (scene.selectedIds.length > 0) {
          void copyToClipboard(scene.getSelectedElements())
          const deletable = scene.selectedIds.filter((id) => !scene.elements[id]?.locked)
          if (deletable.length > 0) {
            scene.beginHistoryEntry()
            scene.removeElements(deletable)
          }
        }
        return
      }
      if (mod && key === 'v') {
        e.preventDefault()
        void handlePaste()
        return
      }
      if (mod && key === 'g') {
        e.preventDefault()
        if (e.shiftKey) scene.ungroupSelected()
        else scene.groupSelected()
        return
      }
      if (mod && (key === ']' || key === '[')) {
        e.preventDefault()
        if (key === ']') (e.shiftKey ? scene.bringToFront : scene.bringForward)(scene.selectedIds)
        else (e.shiftKey ? scene.sendToBack : scene.sendBackward)(scene.selectedIds)
        return
      }
      if (mod && (key === '=' || key === '+')) {
        e.preventDefault()
        zoomByFactor(1.25)
        return
      }
      if (mod && key === '-') {
        e.preventDefault()
        zoomByFactor(0.8)
        return
      }
      if (mod && key === '0') {
        e.preventDefault()
        resetZoomTo100()
        return
      }
      if (!mod && e.shiftKey && key === '1') {
        fitToScreen()
        return
      }
      if (key === '?') {
        ui.setDialog('shortcuts')
        return
      }

      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) && scene.selectedIds.length > 0) {
        e.preventDefault()
        const delta = e.shiftKey ? 10 : 1
        const dx = key === 'arrowleft' ? -delta : key === 'arrowright' ? delta : 0
        const dy = key === 'arrowup' ? -delta : key === 'arrowdown' ? delta : 0
        if (!e.repeat) scene.beginHistoryEntry()
        scene.updateElements(
          scene.selectedIds.map((id) => {
            const el = scene.elements[id]
            return { id, patch: { x: el.x + dx, y: el.y + dy } }
          }),
        )
        const boundUpdates = computeBoundArrowUpdates(useSceneStore.getState().elements, new Set(scene.selectedIds))
        if (boundUpdates.length > 0) useSceneStore.getState().updateElements(boundUpdates)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
