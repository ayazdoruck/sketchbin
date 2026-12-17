import { useRef } from 'react'
import { useSceneStore } from '../../state/sceneStore'
import { useUiStore } from '../../state/uiStore'
import { copyToClipboard, readClipboardElements } from '../../utils/clipboard'
import { duplicateElement } from '../../engine/elements/factory'
import { screenToScene } from '../../engine/geometry/viewport'
import { usePresence } from '../../hooks/usePresence'
import styles from './ContextMenu.module.css'

export const ContextMenu = () => {
  const contextMenu = useUiStore((s) => s.contextMenu)
  const setContextMenu = useUiStore((s) => s.setContextMenu)
  const viewport = useUiStore((s) => s.viewport)
  const { shouldRender, isVisible } = usePresence(contextMenu !== null, 120)
  const lastMenuRef = useRef(contextMenu)
  if (contextMenu) lastMenuRef.current = contextMenu
  const menuPos = contextMenu ?? lastMenuRef.current

  const elements = useSceneStore((s) => s.elements)
  const selectedIds = useSceneStore((s) => s.selectedIds)
  const addElements = useSceneStore((s) => s.addElements)
  const setSelectedIds = useSceneStore((s) => s.setSelectedIds)
  const removeElements = useSceneStore((s) => s.removeElements)
  const updateElements = useSceneStore((s) => s.updateElements)
  const beginHistoryEntry = useSceneStore((s) => s.beginHistoryEntry)
  const bringForward = useSceneStore((s) => s.bringForward)
  const sendBackward = useSceneStore((s) => s.sendBackward)
  const bringToFront = useSceneStore((s) => s.bringToFront)
  const sendToBack = useSceneStore((s) => s.sendToBack)
  const groupSelected = useSceneStore((s) => s.groupSelected)
  const ungroupSelected = useSceneStore((s) => s.ungroupSelected)

  if (!shouldRender || !menuPos) return null
  const hasSelection = selectedIds.length > 0
  const selectedElements = selectedIds.map((id) => elements[id]).filter(Boolean)
  const close = () => setContextMenu(null)

  const run = (fn: () => void) => () => {
    fn()
    close()
  }

  const handleCopy = () => void copyToClipboard(selectedElements as never[])
  const handleCut = () => {
    void copyToClipboard(selectedElements as never[])
    const deletable = selectedIds.filter((id) => !elements[id]?.locked)
    if (deletable.length > 0) {
      beginHistoryEntry()
      removeElements(deletable)
    }
  }
  const handlePaste = async () => {
    const scenePoint = screenToScene({ x: menuPos.x, y: menuPos.y }, viewport)
    const copies = await readClipboardElements()
    if (copies.length === 0) return
    const bboxX = Math.min(...copies.map((c) => c.x))
    const bboxY = Math.min(...copies.map((c) => c.y))
    beginHistoryEntry()
    const placed = copies.map((c) => ({ ...c, x: scenePoint.x + (c.x - bboxX), y: scenePoint.y + (c.y - bboxY) }))
    addElements(placed)
    setSelectedIds(placed.map((p) => p.id))
  }
  const handleDuplicate = () => {
    beginHistoryEntry()
    const copies = selectedElements.map((el) => duplicateElement(el!))
    addElements(copies)
    setSelectedIds(copies.map((c) => c.id))
  }
  const handleDelete = () => {
    beginHistoryEntry()
    removeElements(selectedIds)
  }
  const handleSelectAll = () => setSelectedIds(Object.keys(elements))
  const allSelectedLocked = hasSelection && selectedElements.every((el) => el?.locked)
  const handleToggleLock = () => {
    beginHistoryEntry()
    updateElements(selectedIds.map((id) => ({ id, patch: { locked: !allSelectedLocked } })))
  }

  return (
    <>
      <div className={styles.backdrop} onClick={close} onContextMenu={(e) => e.preventDefault()} />
      <div className={styles.menu} data-visible={isVisible} style={{ top: menuPos.y, left: menuPos.x }}>
        {hasSelection ? (
          <>
            <button type="button" className={styles.item} onClick={run(handleCopy)}>
              Copy <span className={styles.shortcut}>Ctrl+C</span>
            </button>
            <button type="button" className={styles.item} onClick={run(handleCut)}>
              Cut <span className={styles.shortcut}>Ctrl+X</span>
            </button>
            <button type="button" className={styles.item} onClick={run(handleDuplicate)}>
              Duplicate <span className={styles.shortcut}>Ctrl+D</span>
            </button>
            <div className={styles.divider} />
            <button type="button" className={styles.item} onClick={run(() => bringToFront(selectedIds))}>
              Bring to front <span className={styles.shortcut}>Ctrl+Shift+]</span>
            </button>
            <button type="button" className={styles.item} onClick={run(() => bringForward(selectedIds))}>
              Bring forward <span className={styles.shortcut}>Ctrl+]</span>
            </button>
            <button type="button" className={styles.item} onClick={run(() => sendBackward(selectedIds))}>
              Send backward <span className={styles.shortcut}>Ctrl+[</span>
            </button>
            <button type="button" className={styles.item} onClick={run(() => sendToBack(selectedIds))}>
              Send to back <span className={styles.shortcut}>Ctrl+Shift+[</span>
            </button>
            <div className={styles.divider} />
            {selectedIds.length > 1 && (
              <button type="button" className={styles.item} onClick={run(groupSelected)}>
                Group selection <span className={styles.shortcut}>Ctrl+G</span>
              </button>
            )}
            {selectedElements.some((el) => el && el.groupIds.length > 0) && (
              <button type="button" className={styles.item} onClick={run(ungroupSelected)}>
                Ungroup <span className={styles.shortcut}>Ctrl+Shift+G</span>
              </button>
            )}
            <div className={styles.divider} />
            <button type="button" className={styles.item} onClick={run(handleToggleLock)}>
              {allSelectedLocked ? 'Unlock' : 'Lock'}
            </button>
            {!allSelectedLocked && (
              <button type="button" className={styles.item} onClick={run(handleDelete)}>
                Delete <span className={styles.shortcut}>Del</span>
              </button>
            )}
          </>
        ) : (
          <>
            <button type="button" className={styles.item} onClick={run(() => void handlePaste())}>
              Paste <span className={styles.shortcut}>Ctrl+V</span>
            </button>
            <button type="button" className={styles.item} onClick={run(handleSelectAll)}>
              Select all <span className={styles.shortcut}>Ctrl+A</span>
            </button>
          </>
        )}
      </div>
    </>
  )
}
