import { useUiStore } from '../../state/uiStore'
import { useSceneStore } from '../../state/sceneStore'
import { clearDatabase } from '../../persistence/db'
import { CloseIcon } from '../icons'
import styles from './Dialog.module.css'

const SHORTCUTS: Array<{ label: string; keys: string }> = [
  { label: 'Selection tool', keys: 'V' },
  { label: 'Rectangle', keys: 'R' },
  { label: 'Diamond', keys: 'D' },
  { label: 'Ellipse', keys: 'O' },
  { label: 'Arrow', keys: 'A' },
  { label: 'Line', keys: 'L' },
  { label: 'Draw (freehand)', keys: 'P' },
  { label: 'Text', keys: 'T' },
  { label: 'Insert image', keys: 'I' },
  { label: 'Eraser', keys: 'E' },
  { label: 'Hand / pan', keys: 'H, or hold Space' },
  { label: 'Undo', keys: 'Ctrl+Z' },
  { label: 'Redo', keys: 'Ctrl+Shift+Z' },
  { label: 'Copy / Paste', keys: 'Ctrl+C / Ctrl+V' },
  { label: 'Duplicate', keys: 'Ctrl+D' },
  { label: 'Delete', keys: 'Delete' },
  { label: 'Select all', keys: 'Ctrl+A' },
  { label: 'Group / Ungroup', keys: 'Ctrl+G / Ctrl+Shift+G' },
  { label: 'Bring forward / backward', keys: 'Ctrl+] / Ctrl+[' },
  { label: 'Nudge selection', keys: 'Arrow keys (Shift = 10px)' },
  { label: 'Zoom in / out', keys: 'Ctrl + Scroll, or Ctrl+=/−' },
  { label: 'Reset zoom', keys: 'Ctrl+0' },
  { label: 'Zoom to fit', keys: 'Shift+1' },
  { label: 'Cancel current action', keys: 'Esc' },
  { label: 'Keep tool active after drawing', keys: 'Toolbar lock icon' },
]

export const DialogHost = () => {
  const dialog = useUiStore((s) => s.dialog)
  const setDialog = useUiStore((s) => s.setDialog)
  const replaceScene = useSceneStore((s) => s.replaceScene)

  if (!dialog) return null
  const close = () => setDialog(null)

  if (dialog === 'shortcuts') {
    return (
      <div className={styles.backdrop} onClick={close}>
        <div className={styles.dialog} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Keyboard shortcuts">
          <div className={styles.header}>
            <h2 className={styles.title}>Keyboard shortcuts</h2>
            <button type="button" className={styles.closeButton} onClick={close} aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          <div className={styles.shortcutTable}>
            {SHORTCUTS.map((s) => (
              <div className={styles.shortcutRow} key={s.label}>
                <span>{s.label}</span>
                <span className={styles.kbd}>{s.keys}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (dialog === 'clear-confirm') {
    const handleConfirm = async () => {
      replaceScene({}, [])
      await clearDatabase()
      close()
    }
    return (
      <div className={styles.backdrop} onClick={close}>
        <div className={styles.dialog} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Clear canvas">
          <div className={styles.header}>
            <h2 className={styles.title}>Clear the canvas?</h2>
            <button type="button" className={styles.closeButton} onClick={close} aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          <p className={styles.body}>
            This removes every element from the current drawing and clears locally saved data. This cannot be undone.
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.secondaryButton} onClick={close}>
              Cancel
            </button>
            <button type="button" className={styles.dangerButton} onClick={() => void handleConfirm()}>
              Clear canvas
            </button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
