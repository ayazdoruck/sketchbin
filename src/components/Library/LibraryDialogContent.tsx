import { useEffect, useState } from 'react'
import { insertLibraryItem, listLibraryItems, removeLibraryItem } from '../../persistence/library'
import type { LibraryItem } from '../../persistence/db'
import { CloseIcon, TrashIcon } from '../icons'
import dialogStyles from '../Dialogs/Dialog.module.css'
import styles from './Library.module.css'

interface LibraryDialogContentProps {
  onClose: () => void
}

/** Lists saved reusable components (see `persistence/library.ts`) — each inserted additively into
 * the current drawing, never a destructive replace, same philosophy as Templates. Items are saved
 * from the properties panel's "Save to library" action on a selection, not from this dialog. */
export const LibraryDialogContent = ({ onClose }: LibraryDialogContentProps) => {
  const [items, setItems] = useState<LibraryItem[] | null>(null)

  useEffect(() => {
    void listLibraryItems().then(setItems)
  }, [])

  const handleInsert = (item: LibraryItem) => {
    insertLibraryItem(item)
    onClose()
  }

  const handleDelete = async (id: string) => {
    await removeLibraryItem(id)
    setItems((prev) => prev?.filter((i) => i.id !== id) ?? null)
  }

  return (
    <>
      <div className={dialogStyles.header}>
        <h2 className={dialogStyles.title}>Library</h2>
        <button type="button" className={dialogStyles.closeButton} onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
      </div>
      <p className={dialogStyles.body}>
        Reusable components saved from a selection — select something on the canvas and use "Save to library" in the properties panel.
      </p>
      {items === null && <p className={styles.empty}>Loading…</p>}
      {items !== null && items.length === 0 && <p className={styles.empty}>Nothing saved yet.</p>}
      {items !== null && items.length > 0 && (
        <div className={styles.grid}>
          {items.map((item) => (
            <div key={item.id} className={styles.row}>
              <button type="button" className={styles.card} onClick={() => handleInsert(item)}>
                <span className={styles.cardTitle}>{item.name}</span>
                <span className={styles.cardMeta}>{item.elementOrder.length} element{item.elementOrder.length === 1 ? '' : 's'}</span>
              </button>
              <button type="button" className={styles.deleteButton} title="Delete from library" onClick={() => void handleDelete(item.id)}>
                <TrashIcon />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
