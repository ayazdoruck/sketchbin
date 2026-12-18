import { useEffect, useState } from 'react'
import { useAuthStore } from '../../state/authStore'
import dialogStyles from '../Dialogs/Dialog.module.css'
import styles from './Auth.module.css'

type Mode = 'sign-in' | 'sign-up' | 'reset'

interface AuthDialogContentProps {
  onClose: () => void
}

/** The sign-in/sign-up/reset-password form shown inside the shared Dialog shell (`DialogHost.tsx`,
 * `dialog === 'auth'`). Accounts are entirely optional — this is reached only by an explicit "Sign
 * in" menu action, never a gate blocking the canvas. The one exception is the password-recovery
 * form, which `App.tsx` forces this dialog open for (see `isPasswordRecovery`) since there's no
 * other reasonable place to land after clicking a reset-password email link. */
export const AuthDialogContent = ({ onClose }: AuthDialogContentProps) => {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [awaitingEmailConfirmation, setAwaitingEmailConfirmation] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const error = useAuthStore((s) => s.error)
  const clearError = useAuthStore((s) => s.clearError)
  const signInWithPassword = useAuthStore((s) => s.signInWithPassword)
  const signUpWithPassword = useAuthStore((s) => s.signUpWithPassword)
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset)
  const updatePassword = useAuthStore((s) => s.updatePassword)
  const status = useAuthStore((s) => s.status)
  const isPasswordRecovery = useAuthStore((s) => s.isPasswordRecovery)

  // A fresh sign-in completes asynchronously via onAuthStateChange — close the dialog once it
  // lands. Not while a password-recovery form is showing, though: that one closes itself, on its
  // own success, via handleSetNewPassword below — `status` is already 'signed-in' the whole time a
  // recovery session is active, so without this guard the dialog would auto-close the instant it
  // opened, before the user ever got to type a new password.
  useEffect(() => {
    if (status === 'signed-in' && !isPasswordRecovery) onClose()
  }, [status, isPasswordRecovery, onClose])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    if (mode === 'sign-in') {
      await signInWithPassword(email, password)
    } else if (mode === 'sign-up') {
      const result = await signUpWithPassword(email, password)
      setAwaitingEmailConfirmation(result.awaitingEmailConfirmation)
    } else {
      const result = await requestPasswordReset(email)
      if (!result.error) setResetSent(true)
    }
    setSubmitting(false)
  }

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    const result = await updatePassword(newPassword)
    setSubmitting(false)
    if (!result.error) onClose()
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    setResetSent(false)
    clearError()
  }

  if (isPasswordRecovery) {
    return (
      <>
        <div className={dialogStyles.header}>
          <h2 className={dialogStyles.title}>Set a new password</h2>
        </div>
        <form className={styles.form} onSubmit={(e) => void handleSetNewPassword(e)}>
          <label className={styles.field}>
            <span className={styles.label}>New password</span>
            <input
              type="password"
              className={styles.input}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
              autoFocus
            />
          </label>
          {error && <p className={styles.error}>{error}</p>}
          <div className={dialogStyles.actions}>
            <button type="submit" className={styles.primaryButton} disabled={submitting}>
              {submitting ? 'Please wait…' : 'Set new password'}
            </button>
          </div>
        </form>
      </>
    )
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

  if (mode === 'reset' && resetSent) {
    return (
      <>
        <div className={dialogStyles.header}>
          <h2 className={dialogStyles.title}>Check your email</h2>
        </div>
        <p className={dialogStyles.body}>
          If an account exists for <strong>{email}</strong>, we sent a password-reset link to it.
        </p>
        <div className={dialogStyles.actions}>
          <button type="button" className={dialogStyles.secondaryButton} onClick={onClose}>
            Close
          </button>
        </div>
      </>
    )
  }

  if (mode === 'reset') {
    return (
      <>
        <div className={dialogStyles.header}>
          <h2 className={dialogStyles.title}>Reset your password</h2>
        </div>
        <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
          <label className={styles.field}>
            <span className={styles.label}>Email</span>
            <input type="email" className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus />
          </label>
          {error && <p className={styles.error}>{error}</p>}
          <div className={dialogStyles.actions}>
            <button type="button" className={dialogStyles.secondaryButton} onClick={() => switchMode('sign-in')}>
              Back
            </button>
            <button type="submit" className={styles.primaryButton} disabled={submitting}>
              {submitting ? 'Please wait…' : 'Send reset link'}
            </button>
          </div>
        </form>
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
        {mode === 'sign-in' && (
          <button type="button" className={styles.linkButton} onClick={() => switchMode('reset')}>
            Forgot password?
          </button>
        )}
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
