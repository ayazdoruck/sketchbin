import { useEffect, useState } from 'react'
import { useAuthStore } from '../../state/authStore'
import dialogStyles from '../Dialogs/Dialog.module.css'
import styles from './Auth.module.css'

type Mode = 'sign-in' | 'sign-up'

interface AuthDialogContentProps {
  onClose: () => void
}

/** The sign-in/sign-up form shown inside the shared Dialog shell (`DialogHost.tsx`, `dialog ===
 * 'auth'`). Accounts are entirely optional — this is reached only by an explicit "Sign in" menu
 * action, never a gate blocking the canvas. */
export const AuthDialogContent = ({ onClose }: AuthDialogContentProps) => {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [awaitingEmailConfirmation, setAwaitingEmailConfirmation] = useState(false)
  const error = useAuthStore((s) => s.error)
  const clearError = useAuthStore((s) => s.clearError)
  const signInWithPassword = useAuthStore((s) => s.signInWithPassword)
  const signUpWithPassword = useAuthStore((s) => s.signUpWithPassword)
  const status = useAuthStore((s) => s.status)

  // A fresh sign-in completes asynchronously via onAuthStateChange — close the dialog once it lands.
  useEffect(() => {
    if (status === 'signed-in') onClose()
  }, [status, onClose])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    if (mode === 'sign-in') {
      await signInWithPassword(email, password)
    } else {
      const result = await signUpWithPassword(email, password)
      setAwaitingEmailConfirmation(result.awaitingEmailConfirmation)
    }
    setSubmitting(false)
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    clearError()
  }

  if (awaitingEmailConfirmation) {
    return (
      <>
        <div className={dialogStyles.header}>
          <h2 className={dialogStyles.title}>Check your email</h2>
        </div>
        <p className={dialogStyles.body}>
          We sent a confirmation link to <strong>{email}</strong>. Click it to finish creating your account, then come back and sign in.
        </p>
        <div className={dialogStyles.actions}>
          <button type="button" className={dialogStyles.secondaryButton} onClick={onClose}>
            Close
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <div className={dialogStyles.header}>
        <h2 className={dialogStyles.title}>{mode === 'sign-in' ? 'Sign in' : 'Create an account'}</h2>
      </div>
      <div className={styles.modeToggle}>
        <button type="button" className={styles.modeButton} data-active={mode === 'sign-in'} onClick={() => switchMode('sign-in')}>
          Sign in
        </button>
        <button type="button" className={styles.modeButton} data-active={mode === 'sign-up'} onClick={() => switchMode('sign-up')}>
          Create account
        </button>
      </div>
      <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <input
            type="email"
            className={styles.input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Password</span>
          <input
            type="password"
            className={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            minLength={6}
            required
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
        <div className={dialogStyles.actions}>
          <button type="button" className={dialogStyles.secondaryButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.primaryButton} disabled={submitting}>
            {submitting ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
          </button>
        </div>
      </form>
    </>
  )
}
