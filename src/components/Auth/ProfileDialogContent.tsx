import { useState } from 'react'
import { useAuthStore } from '../../state/authStore'
import dialogStyles from '../Dialogs/Dialog.module.css'
import styles from './Auth.module.css'

interface ProfileDialogContentProps {
  onClose: () => void
}

/** Edits the signed-in user's `profiles` row (display name, avatar URL). Avatar is a plain URL
 * field, not an upload — building upload infrastructure just for a profile picture wasn't worth it
 * alongside the drawing-file cloud storage this same mission pass already needed to build; a user
 * who wants a custom avatar pastes a link to one they host elsewhere. */
export const ProfileDialogContent = ({ onClose }: ProfileDialogContentProps) => {
  const email = useAuthStore((s) => s.email)
  const displayName = useAuthStore((s) => s.displayName)
  const avatarUrl = useAuthStore((s) => s.avatarUrl)
  const updateProfile = useAuthStore((s) => s.updateProfile)

  const [name, setName] = useState(displayName ?? '')
  const [avatar, setAvatar] = useState(avatarUrl ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const result = await updateProfile({ displayName: name.trim(), avatarUrl: avatar.trim() })
    setSubmitting(false)
    if (result.error) setError(result.error)
    else onClose()
  }

  return (
    <>
      <div className={dialogStyles.header}>
        <h2 className={dialogStyles.title}>Profile</h2>
      </div>
      <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <input type="email" className={styles.input} value={email ?? ''} disabled />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Display name</span>
          <input type="text" className={styles.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Avatar URL</span>
          <input type="url" className={styles.input} value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://…" />
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <div className={dialogStyles.actions}>
          <button type="button" className={dialogStyles.secondaryButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.primaryButton} disabled={submitting}>
            {submitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </>
  )
}
