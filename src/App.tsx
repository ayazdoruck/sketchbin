import { useEffect, useState } from 'react'
import { AppShell } from './components/Layout/AppShell'
import { useUiStore } from './state/uiStore'
import { useAuthStore } from './state/authStore'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { startAutosave, restoreSceneFromDb } from './persistence/autosave'
import { reconcileOnSignIn } from './persistence/cloudSync'

function App() {
  const theme = useUiStore((s) => s.theme)
  const motionPreference = useUiStore((s) => s.motionPreference)
  const isPasswordRecovery = useAuthStore((s) => s.isPasswordRecovery)
  const [ready, setReady] = useState(false)
  useKeyboardShortcuts()

  // Clicking a password-reset email link lands back here with a recovery session — there's no
  // other reasonable place for that to go, so force the sign-in dialog open; it shows the
  // "set a new password" form instead of the normal sign-in form whenever this is true (see
  // AuthDialogContent).
  useEffect(() => {
    if (isPasswordRecovery) useUiStore.getState().setDialog('auth')
  }, [isPasswordRecovery])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    // 'system' intentionally sets no attribute: the CSS media query alone then drives it, which
    // stays correct even if the OS preference changes without a page reload. Only an explicit
    // override needs a JS-set attribute.
    if (motionPreference === 'system') delete document.documentElement.dataset.motion
    else document.documentElement.dataset.motion = motionPreference
  }, [motionPreference])

  useEffect(() => {
    useAuthStore.getState().setOnSignedIn((userId) => {
      void reconcileOnSignIn(userId)
    })
    return useAuthStore.getState().init()
  }, [])

  useEffect(() => {
    // Guards the async completion below against firing after this effect has already been cleaned
    // up (React StrictMode's dev-only double-invoke runs mount → cleanup → mount; without this, the
    // *first* mount's `restoreSceneFromDb().finally(...)` can still resolve after its own cleanup
    // already ran — since `stopAutosave` wasn't assigned yet when that cleanup fired, it leaks a
    // subscription that then double-fires every future save, local and cloud alike).
    let cancelled = false
    let stopAutosave: (() => void) | undefined
    restoreSceneFromDb()
      .catch((err: unknown) => {
        console.error('Sketchbin: failed to restore the saved drawing.', err)
      })
      .finally(() => {
        if (cancelled) return
        stopAutosave = startAutosave()
        setReady(true)
      })
    return () => {
      cancelled = true
      stopAutosave?.()
    }
  }, [])

  if (!ready) return null

  return <AppShell />
}

export default App
