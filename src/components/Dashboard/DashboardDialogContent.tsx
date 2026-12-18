import { useEffect, useState } from 'react'
import { useAuthStore } from '../../state/authStore'
import { useUiStore } from '../../state/uiStore'
import { getCurrentDrawingId } from '../../persistence/cloudSync'
import { createNewDrawing, deleteDrawing, listMyDrawings, openDrawing, renameDrawing, type DrawingSummary } from '../../persistence/dashboard'
import { CloseIcon, TrashIcon } from '../icons'
import dialogStyles from '../Dialogs/Dialog.module.css'
import styles from './Dashboard.module.css'

interface DashboardDialogContentProps {
  onClose: () => void
}

const formatUpdatedAt = (iso: string): string => {
  const date = new Date(iso)
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** "My Drawings" — every cloud drawing the signed-in user owns (the `drawings` table always
 * supported many per user; this is the first UI that actually lists more than "the one"). Opening a
 * different drawing replaces the local scene and repoints the sync engine (`cloudSync.ts
 * #setCurrentDrawing`) at it — the drawing that was open before stays exactly as it was last synced,
 * nothing is lost by switching away from it. */
export const DashboardDialogContent = ({ onClose }: DashboardDialogContentProps) => {
  const userId = useAuthStore((s) => s.userId)
  const [drawings, setDrawings] = useState<DrawingSummary[] | null>(null)
  const [busy, setBusy] = useState(false)
  const currentId = userId ? getCurrentDrawingId(userId) : null

  const refresh = async () => {
    if (!userId) return
    setDrawings(await listMyDrawings(userId))
  }

  useEffect(() => {
    if (!userId) return
    // Same StrictMode-safe pattern as App.tsx's effects: without `cancelled`, the dev-only
    // mount→cleanup→mount double-invoke would let the *first* mount's fetch resolve and call
    // `setDrawings` after this instance was already torn down.
    let cancelled = false
    void listMyDrawings(userId).then((items) => {
      if (!cancelled) setDrawings(items)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  const handleOpen = async (id: string) => {
    if (!userId || busy) return
    setBusy(true)
    await openDrawing(userId, id)
    setBusy(false)
    onClose()
  }

  const handleNew = async () => {
    if (!userId || busy) return
    setBusy(true)
    await createNewDrawing(userId)
    setBusy(false)
    onClose()
  }

  const handleRename = async (id: string, title: string) => {
    const result = await renameDrawing(id, title)
    if (result.error) useUiStore.getState().setStatusMessage(`Could not rename: ${result.error}`)
    void refresh()
  }

  const handleDelete = async (id: string) => {
    await deleteDrawing(id)
    void refresh()
  }

  return (
    <>
      <div className={dialogStyles.header}>
        <h2 className={dialogStyles.title}>My Drawings</h2>
        <button type="button" className={dialogStyles.closeButton} onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
      </div>
      <div className={dialogStyles.actions} style={{ marginTop: 0, marginBottom: 'var(--sb-space-3)', justifyContent: 'flex-start' }}>
        <button type="button" className={styles.newButton} disabled={busy} onClick={() => void handleNew()}>
          + New drawing
        </button>
      </div>
      {drawings === null && <p className={styles.empty}>Loading…</p>}
      {drawings !== null && drawings.length === 0 && <p className={styles.empty}>No drawings yet.</p>}
      {drawings !== null && drawings.length > 0 && (
        <div className={styles.grid}>
          {drawings.map((drawing) => (
            <div key={drawing.id} className={styles.row}>
              <button type="button" className={styles.card} disabled={busy} onClick={() => void handleOpen(drawing.id)}>
                <input
                  // Remounts (resetting the uncontrolled `defaultValue`) whenever the server-confirmed
                  // title changes — including snapping back to it if a rename attempt silently failed,
                  // rather than leaving the input showing text the server never actually accepted.
                  key={`${drawing.id}-${drawing.title}`}
                  type="text"
                  className={styles.titleInput}
                  defaultValue={drawing.title}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => {
                    const value = e.target.value.trim()
                    if (value && value !== drawing.title) void handleRename(drawing.id, value)
                  }}
                />
                <span className={styles.cardMeta}>
                  {drawing.id === currentId ? 'Currently open · ' : ''}
                  Updated {formatUpdatedAt(drawing.updated_at)}
                </span>
              </button>
              <button type="button" className={styles.deleteButton} title="Delete drawing" onClick={() => void handleDelete(drawing.id)}>
                <TrashIcon />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
