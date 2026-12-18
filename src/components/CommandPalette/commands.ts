import { useSceneStore } from '../../state/sceneStore'
import { useUiStore, type ToolType } from '../../state/uiStore'
import { useAuthStore } from '../../state/authStore'
import { isSupabaseConfigured } from '../../lib/supabaseClient'
import { duplicateElement } from '../../engine/elements/factory'
import { copyToClipboard, readClipboardElements } from '../../utils/clipboard'
import { exportToJson, exportToPng, exportToSvg, downloadBlob } from '../../persistence/exportImport'
import { openSketchbinFilePicker } from '../../persistence/importFlow'
import { saveSelectionToLibraryInteractive } from '../../persistence/library'
import { fitToScreen, resetZoomTo100, zoomByFactor } from '../../engine/viewportActions'

export interface Command {
  id: string
  label: string
  category: 'Tool' | 'Edit' | 'View' | 'File' | 'Help'
  shortcut?: string
  keywords?: string
  run: () => void
}

const TOOL_LABELS: Array<{ tool: ToolType; label: string; shortcut: string }> = [
  { tool: 'selection', label: 'Selection', shortcut: 'V' },
  { tool: 'rectangle', label: 'Rectangle', shortcut: 'R' },
  { tool: 'diamond', label: 'Diamond', shortcut: 'D' },
  { tool: 'triangle', label: 'Triangle', shortcut: 'G' },
  { tool: 'ellipse', label: 'Ellipse', shortcut: 'O' },
  { tool: 'star', label: 'Star', shortcut: 'S' },
  { tool: 'polygon', label: 'Polygon', shortcut: 'Y' },
  { tool: 'frame', label: 'Frame', shortcut: 'F' },
  { tool: 'sticky-note', label: 'Sticky note', shortcut: 'N' },
  { tool: 'arrow', label: 'Arrow', shortcut: 'A' },
  { tool: 'line', label: 'Line', shortcut: 'L' },
  { tool: 'draw', label: 'Draw (freehand)', shortcut: 'P' },
  { tool: 'text', label: 'Text', shortcut: 'T' },
  { tool: 'image', label: 'Insert image', shortcut: 'I' },
  { tool: 'eraser', label: 'Eraser', shortcut: 'E' },
  { tool: 'pan', label: 'Hand / pan', shortcut: 'H' },
]

/**
 * Builds the full command list from a fresh snapshot of scene/ui state. Called once each time the
 * palette opens (not reactively while it's open) — the canvas isn't interactive while the palette's
 * backdrop covers it, so selection/tool state can't change out from under a stale list in practice.
 */
export const buildCommands = (): Command[] => {
  const scene = useSceneStore.getState()
  const ui = useUiStore.getState()
  const hasSelection = scene.selectedIds.length > 0
  const selectedElements = scene.getSelectedElements()
  const allLocked = hasSelection && selectedElements.every((el) => el.locked)

  const commands: Command[] = []

  for (const t of TOOL_LABELS) {
    commands.push({
      id: `tool-${t.tool}`,
      label: t.label,
      category: 'Tool',
      shortcut: t.shortcut,
      keywords: 'tool',
      run: () => ui.setActiveTool(t.tool),
    })
  }

  commands.push(
    { id: 'undo', label: 'Undo', category: 'Edit', shortcut: 'Ctrl+Z', run: () => scene.undo() },
    { id: 'redo', label: 'Redo', category: 'Edit', shortcut: 'Ctrl+Shift+Z', run: () => scene.redo() },
  )

  if (hasSelection) {
    commands.push({
      id: 'copy',
      label: 'Copy',
      category: 'Edit',
      shortcut: 'Ctrl+C',
      run: () => void copyToClipboard(selectedElements),
    })
    commands.push({
      id: 'cut',
      label: 'Cut',
      category: 'Edit',
      shortcut: 'Ctrl+X',
      run: () => {
        void copyToClipboard(selectedElements)
        const deletable = scene.selectedIds.filter((id) => !scene.elements[id]?.locked)
        if (deletable.length > 0) {
          scene.beginHistoryEntry()
          scene.removeElements(deletable)
        }
      },
    })
    commands.push({
      id: 'duplicate',
      label: 'Duplicate',
      category: 'Edit',
      shortcut: 'Ctrl+D',
      run: () => {
        scene.beginHistoryEntry()
        const copies = selectedElements.map((el) => duplicateElement(el))
        scene.addElements(copies)
        scene.setSelectedIds(copies.map((c) => c.id))
      },
    })
    commands.push({
      id: 'save-to-library',
      label: 'Save selection to library',
      category: 'Edit',
      keywords: 'reusable component',
      run: () => void saveSelectionToLibraryInteractive(selectedElements),
    })
    if (!allLocked) {
      commands.push({
        id: 'delete',
        label: 'Delete',
        category: 'Edit',
        shortcut: 'Delete',
        run: () => {
          const deletable = scene.selectedIds.filter((id) => !scene.elements[id]?.locked)
          scene.beginHistoryEntry()
          scene.removeElements(deletable)
        },
      })
    }
    commands.push({
      id: 'toggle-lock',
      label: allLocked ? 'Unlock selection' : 'Lock selection',
      category: 'Edit',
      run: () => {
        scene.beginHistoryEntry()
        scene.updateElements(scene.selectedIds.map((id) => ({ id, patch: { locked: !allLocked } })))
      },
    })
    if (scene.selectedIds.length > 1) {
      commands.push({ id: 'group', label: 'Group selection', category: 'Edit', shortcut: 'Ctrl+G', run: () => scene.groupSelected() })
    }
    if (selectedElements.some((el) => el.groupIds.length > 0)) {
      commands.push({ id: 'ungroup', label: 'Ungroup', category: 'Edit', shortcut: 'Ctrl+Shift+G', run: () => scene.ungroupSelected() })
    }
    commands.push(
      { id: 'bring-front', label: 'Bring to front', category: 'Edit', shortcut: 'Ctrl+Shift+]', run: () => scene.bringToFront(scene.selectedIds) },
      { id: 'bring-forward', label: 'Bring forward', category: 'Edit', shortcut: 'Ctrl+]', run: () => scene.bringForward(scene.selectedIds) },
      { id: 'send-backward', label: 'Send backward', category: 'Edit', shortcut: 'Ctrl+[', run: () => scene.sendBackward(scene.selectedIds) },
      { id: 'send-back', label: 'Send to back', category: 'Edit', shortcut: 'Ctrl+Shift+[', run: () => scene.sendToBack(scene.selectedIds) },
    )
  } else {
    commands.push({
      id: 'paste',
      label: 'Paste',
      category: 'Edit',
      shortcut: 'Ctrl+V',
      run: () => {
        void (async () => {
          const copies = await readClipboardElements()
          if (copies.length === 0) return
          scene.beginHistoryEntry()
          scene.addElements(copies)
          scene.setSelectedIds(copies.map((c) => c.id))
        })()
      },
    })
  }

  commands.push({
    id: 'select-all',
    label: 'Select all',
    category: 'Edit',
    shortcut: 'Ctrl+A',
    run: () => scene.setSelectedIds(Object.keys(scene.elements)),
  })

  commands.push(
    { id: 'zoom-in', label: 'Zoom in', category: 'View', shortcut: 'Ctrl+=', run: () => zoomByFactor(1.25) },
    { id: 'zoom-out', label: 'Zoom out', category: 'View', shortcut: 'Ctrl+-', run: () => zoomByFactor(0.8) },
    { id: 'zoom-reset', label: 'Reset zoom to 100%', category: 'View', shortcut: 'Ctrl+0', run: () => resetZoomTo100() },
    { id: 'zoom-fit', label: 'Fit to screen', category: 'View', shortcut: 'Shift+1', run: () => fitToScreen() },
    { id: 'toggle-grid', label: ui.isGridVisible ? 'Hide grid' : 'Show grid', category: 'View', run: () => ui.toggleGrid() },
    { id: 'toggle-rulers', label: ui.isRulersVisible ? 'Hide rulers' : 'Show rulers', category: 'View', run: () => ui.toggleRulers() },
    {
      id: 'toggle-theme',
      label: ui.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme',
      category: 'View',
      run: () => ui.toggleTheme(),
    },
    {
      id: 'toggle-motion',
      label: ui.isReducedMotionActive() ? 'Disable reduced motion' : 'Reduce motion',
      category: 'View',
      keywords: 'animation accessibility',
      run: () => ui.setMotionPreference(ui.isReducedMotionActive() ? 'full' : 'reduced'),
    },
  )

  commands.push(
    {
      id: 'export-png',
      label: 'Export as PNG',
      category: 'File',
      run: () => {
        void (async () => {
          try {
            const blob = await exportToPng(scene.elements, scene.elementOrder, scene.selectedIds, scene.canvasBackgroundColor)
            downloadBlob(blob, 'sketchbin-drawing.png')
          } catch {
            ui.setStatusMessage('PNG export failed.')
          }
        })()
      },
    },
    {
      id: 'export-svg',
      label: 'Export as SVG',
      category: 'File',
      run: () => downloadBlob(exportToSvg(scene.elements, scene.elementOrder, scene.canvasBackgroundColor), 'sketchbin-drawing.svg'),
    },
    {
      id: 'export-json',
      label: 'Save as Sketchbin file',
      category: 'File',
      run: () => downloadBlob(exportToJson(scene.elements, scene.elementOrder, scene.canvasBackgroundColor), 'sketchbin-drawing.sketchbin.json'),
    },
    {
      id: 'templates',
      label: 'Templates',
      category: 'File',
      keywords: 'insert starter flowchart mind map kanban',
      run: () => ui.setDialog('templates'),
    },
    {
      id: 'library',
      label: 'Library',
      category: 'File',
      keywords: 'reusable component insert',
      run: () => ui.setDialog('library'),
    },
    {
      id: 'import-json',
      label: 'Open Sketchbin file',
      category: 'File',
      keywords: 'import',
      run: () => {
        void (async () => {
          try {
            const imported = await openSketchbinFilePicker()
            if (!imported) return
            scene.replaceScene(imported.elements, imported.elementOrder, imported.canvasBackgroundColor)
            ui.setStatusMessage(`Imported ${imported.elementCount} element${imported.elementCount === 1 ? '' : 's'}.`)
          } catch (err) {
            ui.setStatusMessage(err instanceof Error ? err.message : 'Could not import this file.')
          }
        })()
      },
    },
    { id: 'clear-canvas', label: 'Clear canvas', category: 'File', run: () => ui.setDialog('clear-confirm') },
  )

  commands.push({ id: 'shortcuts', label: 'Keyboard shortcuts', category: 'Help', shortcut: '?', run: () => ui.setDialog('shortcuts') })

  if (isSupabaseConfigured) {
    const auth = useAuthStore.getState()
    if (auth.status === 'signed-in') {
      commands.push({ id: 'dashboard', label: 'My Drawings', category: 'File', keywords: 'dashboard switch open drawings', run: () => ui.setDialog('dashboard') })
      commands.push({ id: 'profile', label: 'Profile', category: 'File', keywords: 'account name avatar', run: () => ui.setDialog('profile') })
      commands.push({ id: 'sign-out', label: 'Sign out', category: 'File', keywords: 'account cloud', run: () => void auth.signOut() })
    } else {
      commands.push({ id: 'sign-in', label: 'Sign in / Create account', category: 'File', keywords: 'account cloud login', run: () => ui.setDialog('auth') })
    }
  }

  return commands
}
