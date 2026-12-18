import { useRef } from 'react'
import { useUiStore } from '../../state/uiStore'
import { useSceneStore } from '../../state/sceneStore'
import { clearDatabase } from '../../persistence/db'
import { applyPendingCloudRow, dismissPendingCloudRow } from '../../persistence/cloudSync'
import { usePresence } from '../../hooks/usePresence'
import { AuthDialogContent } from '../Auth/AuthDialogContent'
import { ProfileDialogContent } from '../Auth/ProfileDialogContent'
import { DashboardDialogContent } from '../Dashboard/DashboardDialogContent'
import { TemplatesDialogContent } from '../Templates/TemplatesDialogContent'
import { LibraryDialogContent } from '../Library/LibraryDialogContent'
import { CloseIcon } from '../icons'
import styles from './Dialog.module.css'

const SHORTCUTS: Array<{ label: string; keys: string }> = [
  { label: 'Command palette', keys: 'Ctrl+K' },
  { label: 'Selection tool', keys: 'V' },
  { label: 'Rectangle', keys: 'R' },
  { label: 'Diamond', keys: 'D' },
  { label: 'Triangle', keys: 'G' },
  { label: 'Ellipse', keys: 'O' },
  { label: 'Star', keys: 'S' },
  { label: 'Polygon', keys: 'Y' },
  { label: 'Frame', keys: 'F' },
  { label: 'Sticky note', keys: 'N' },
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
  { label: 'Cut', keys: 'Ctrl+X' },
  { label: 'Duplicate', keys: 'Ctrl+D' },
  { label: 'Delete', keys: 'Delete' },
  { label: 'Lock / Unlock selection', keys: 'Properties panel or right-click menu' },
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
  const { shouldRender, isVisible } = usePresence(dialog !== null, 160)

  // Keep rendering the last dialog's content while it animates out, even after `dialog` itself
  // has already flipped to null.
  const lastDialogRef = useRef(dialog)
  if (dialog) lastDialogRef.current = dialog
  const activeDialog = dialog ?? lastDialogRef.current

  if (!shouldRender || !activeDialog) return null
  const close = () => setDialog(null)

  const handleConfirmClear = async () => {
    replaceScene({}, [])
    await clearDatabase()
    close()
  }

  return (
    <div className={styles.backdrop} data-visible={isVisible} onClick={close}>
      {activeDialog === 'shortcuts' && (
        <div
          className={styles.dialog}
          data-visible={isVisible}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label="Keyboard shortcuts"
        >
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
      )}

      {activeDialog === 'clear-confirm' && (
        <div
          className={styles.dialog}
          data-visible={isVisible}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label="Clear canvas"
        >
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
            <button type="button" className={styles.dangerButton} onClick={() => void handleConfirmClear()}>
              Clear canvas
            </button>
          </div>
        </div>
      )}

      {activeDialog === 'auth' && (
        <div className={styles.dialog} data-visible={isVisible} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sign in">
          <AuthDialogContent onClose={close} />
        </div>
      )}

      {activeDialog === 'profile' && (
        <div className={styles.dialog} data-visible={isVisible} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Profile">
          <ProfileDialogContent onClose={close} />
        </div>
      )}

      {activeDialog === 'dashboard' && (
        <div className={styles.dialog} data-visible={isVisible} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="My Drawings">
          <DashboardDialogContent onClose={close} />
        </div>
      )}

      {activeDialog === 'templates' && (
        <div className={styles.dialog} data-visible={isVisible} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Templates">
          <TemplatesDialogContent onClose={close} />
        </div>
      )}

      {activeDialog === 'library' && (
        <div className={styles.dialog} data-visible={isVisible} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Library">
          <LibraryDialogContent onClose={close} />
        </div>
      )}

      {activeDialog === 'cloud-conflict' && (
        <div
          className={styles.dialog}
          data-visible={isVisible}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label="Cloud sync conflict"
        >
          <div className={styles.header}>
            <h2 className={styles.title}>Newer drawing in the cloud</h2>
          </div>
          <p className={styles.body}>
            This account has a cloud drawing that's newer than what's open right now, and the one open here has its own changes too. Load the
            cloud version, or keep what's open here (it will overwrite the cloud copy on the next save)?
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.secondaryButton} onClick={dismissPendingCloudRow}>
              Keep this one
            </button>
            <button type="button" className={styles.dangerButton} onClick={() => void applyPendingCloudRow()}>
              Load cloud version
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
