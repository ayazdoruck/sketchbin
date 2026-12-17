import { useEffect, useState } from 'react'
import { AppShell } from './components/Layout/AppShell'
import { useUiStore } from './state/uiStore'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { startAutosave, restoreSceneFromDb } from './persistence/autosave'

function App() {
  const theme = useUiStore((s) => s.theme)
  const [ready, setReady] = useState(false)
  useKeyboardShortcuts()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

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
