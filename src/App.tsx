import { useEffect, useState } from 'react'
import { AppShell } from './components/Layout/AppShell'
import { useUiStore } from './state/uiStore'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { startAutosave, restoreSceneFromDb } from './persistence/autosave'

function App() {
  const theme = useUiStore((s) => s.theme)
  const motionPreference = useUiStore((s) => s.motionPreference)
  const [ready, setReady] = useState(false)
  useKeyboardShortcuts()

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
    let stopAutosave: (() => void) | undefined
    restoreSceneFromDb()
      .catch((err: unknown) => {
        console.error('Sketchbin: failed to restore the saved drawing.', err)
      })
      .finally(() => {
        stopAutosave = startAutosave()
        setReady(true)
      })
    return () => stopAutosave?.()
  }, [])

  if (!ready) return null

  return <AppShell />
}

export default App
