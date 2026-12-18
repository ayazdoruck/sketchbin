const DB_NAME = 'sketchbin-db'
// Bumped for the library store below — IndexedDB's `onupgradeneeded` only runs the *new* branch for
// an existing database, so adding the store this way never touches the already-persisted
// scenes/files data.
const DB_VERSION = 2
const SCENES_STORE = 'scenes'
const FILES_STORE = 'files'
const LIBRARY_STORE = 'library'
export const CURRENT_SCENE_ID = 'current'

let dbPromise: Promise<IDBDatabase> | null = null

export const openDatabase = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(SCENES_STORE)) db.createObjectStore(SCENES_STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(FILES_STORE)) db.createObjectStore(FILES_STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(LIBRARY_STORE)) db.createObjectStore(LIBRARY_STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return dbPromise
}

export interface PersistedScene {
  id: string
  elements: Record<string, unknown>
  elementOrder: string[]
  viewport: { scrollX: number; scrollY: number; zoom: number }
  /** Optional so older saved scenes (written before this field existed) still load correctly —
   * callers should treat a missing value as `'transparent'` (the theme-default sentinel). */
  canvasBackgroundColor?: string
  updatedAt: number
}

export const saveSceneToDb = async (scene: Omit<PersistedScene, 'id' | 'updatedAt'>): Promise<void> => {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(SCENES_STORE, 'readwrite')
    tx.objectStore(SCENES_STORE).put({ id: CURRENT_SCENE_ID, ...scene, updatedAt: Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export const loadSceneFromDb = async (): Promise<PersistedScene | null> => {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SCENES_STORE, 'readonly')
    const req = tx.objectStore(SCENES_STORE).get(CURRENT_SCENE_ID)
    req.onsuccess = () => resolve((req.result as PersistedScene | undefined) ?? null)
    req.onerror = () => reject(req.error)
  })
}

export const saveFileBlob = async (id: string, blob: Blob, mimeType: string): Promise<void> => {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readwrite')
    tx.objectStore(FILES_STORE).put({ id, blob, mimeType, createdAt: Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export const loadFileBlob = async (id: string): Promise<{ blob: Blob; mimeType: string } | null> => {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILES_STORE, 'readonly')
    const req = tx.objectStore(FILES_STORE).get(id)
    req.onsuccess = () => {
      const result = req.result as { blob: Blob; mimeType: string } | undefined
      resolve(result ? { blob: result.blob, mimeType: result.mimeType } : null)
    }
    req.onerror = () => reject(req.error)
  })
}

export interface LibraryItem {
  id: string
  name: string
  /** Element positions are stored relative to the saved selection's own top-left corner (0, 0) —
   * the same convention `engine/templates/templates.ts` uses — so inserting later can offset them
   * to wherever makes sense (current viewport center) regardless of where they originally lived. */
  elements: Record<string, unknown>[]
  elementOrder: string[]
  createdAt: number
}

export const saveLibraryItem = async (item: Omit<LibraryItem, 'createdAt'>): Promise<void> => {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LIBRARY_STORE, 'readwrite')
    tx.objectStore(LIBRARY_STORE).put({ ...item, createdAt: Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export const loadLibraryItems = async (): Promise<LibraryItem[]> => {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIBRARY_STORE, 'readonly')
    const req = tx.objectStore(LIBRARY_STORE).getAll()
    req.onsuccess = () => resolve((req.result as LibraryItem[]).sort((a, b) => b.createdAt - a.createdAt))
    req.onerror = () => reject(req.error)
  })
}

export const deleteLibraryItem = async (id: string): Promise<void> => {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LIBRARY_STORE, 'readwrite')
    tx.objectStore(LIBRARY_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

/** Deliberately not included in `clearDatabase`'s wipe — a saved component library is a personal
 * collection meant to outlive any one drawing, the same reason "Clear canvas" doesn't ask about it. */
export const clearDatabase = async (): Promise<void> => {
  const db = await openDatabase()
  await Promise.all(
    [SCENES_STORE, FILES_STORE].map(
      (store) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(store, 'readwrite')
          tx.objectStore(store).clear()
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }),
    ),
  )
}
