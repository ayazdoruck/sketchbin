import { useUiStore } from '../../state/uiStore'
import { usePresence } from '../../hooks/usePresence'
import { AlertIcon, CheckIcon, SpinnerIcon } from '../icons'
import styles from './SaveStatusIndicator.module.css'

const LABEL: Record<'saving' | 'saved' | 'error', string> = {
  saving: 'Saving…',
  saved: 'Saved',
  error: 'Save failed',
}

/**
 * Reflects the local IndexedDB autosave lifecycle (see `persistence/autosave.ts`). Deliberately
 * built around the same `SaveStatus` shape Priority 3's cloud sync will extend (adding states like
 * 'offline'/'sync-pending') rather than as a one-off local-only widget.
 */
export const SaveStatusIndicator = () => {
  const status = useUiStore((s) => s.saveStatus)
  const { shouldRender, isVisible } = usePresence(status !== 'idle', 160)

  if (!shouldRender || status === 'idle') return null

  return (
    <div className={styles.indicator} data-visible={isVisible} data-status={status} role="status">
      <span className={styles.icon}>
        {status === 'saving' && (
          <span className="sb-spin" style={{ display: 'flex' }}>
            <SpinnerIcon />
          </span>
        )}
        {status === 'saved' && <CheckIcon />}
        {status === 'error' && <AlertIcon />}
      </span>
      {LABEL[status]}
    </div>
  )
}
