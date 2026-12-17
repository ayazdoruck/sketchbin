/**
 * Small, synchronous localStorage-backed preference store for settings that should survive a
 * reload even before any account system exists (theme, motion preference). Deliberately separate
 * from the IndexedDB-backed scene persistence (`persistence/db.ts`) — these are tiny UI preferences,
 * not drawing data, and don't belong in the same store or the same async API.
 */

const STORAGE_KEY = 'sketchbin:prefs'

interface LocalPrefs {
  theme?: 'light' | 'dark'
  motionPreference?: 'system' | 'reduced' | 'full'
}

const readAll = (): LocalPrefs => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as LocalPrefs) : {}
  } catch {
    // Private browsing / storage disabled / corrupted value — fall back to defaults silently.
    return {}
  }
}

const writeAll = (prefs: LocalPrefs): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Not critical: the app still works for this session, it just won't remember next time.
  }
}

export const readLocalPrefs = (): LocalPrefs => readAll()

export const writeLocalPref = <K extends keyof LocalPrefs>(key: K, value: LocalPrefs[K]): void => {
  writeAll({ ...readAll(), [key]: value })
}
