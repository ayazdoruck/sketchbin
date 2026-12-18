import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'
import { useAuthStore } from '../state/authStore'
import { useSceneStore } from '../state/sceneStore'
import { useUiStore, type Viewport } from '../state/uiStore'
import type { ElementMap, SketchElement } from '../types/elements'
import { ensureImagesAvailableLocally, uploadImagesForPush } from './imageStorage'

const CLOUD_PUSH_DELAY_MS = 1500

interface CloudDrawingRow {
  id: string
  elements: SketchElement[]
  element_order: string[]
  viewport: Viewport | null
  canvas_background_color: string
  version: number
  updated_at: string
}

/** The last version this tab is known to have written/read, used as an optimistic-concurrency
 * guard on the next UPDATE (`.eq('version', knownVersion)`) — the `drawings_bump_version` trigger
 * on the Supabase side increments `version` server-side on every write, so a mismatch here means
 * another session touched this drawing since we last saw it. Reset on every sign-in so a prior
 * user's session can never bleed into the next one on a shared browser tab. */
let knownVersion: number | null = null
let pushTimer: ReturnType<typeof setTimeout> | null = null
let pushInFlight: Promise<void> | null = null

/** A cloud row that's strictly newer than the local drawing but can't be auto-adopted because the
 * local drawing has real content of its own — surfaced via the `cloud-conflict` dialog instead of
 * silently picking a side. Set by `reconcileOnSignIn`, consumed by `applyPendingCloudRow`/
 * `dismissPendingCloudRow` (called from `DialogHost`). */
let pendingCloudRow: CloudDrawingRow | null = null

const cloudIdKey = (userId: string): string => `sketchbin:cloudDrawingId:${userId}`
/** The last cloud `version` this *browser* has actually seen (pushed or pulled), persisted per
 * drawing id so it survives reloads. This is what makes reconcile's conflict check correct: compare
 * against the version this device last synced, never against wall-clock timestamps — the local
 * (500ms) and cloud (1500ms) autosave pipelines finish persisting the *same* edit at different
 * times, so comparing `updated_at` timestamps between them flags a false conflict on nearly every
 * reload. Comparing versions instead only flags a real conflict: this device's copy is behind a
 * version it has never seen, meaning some other session wrote it. */
const cloudVersionKey = (drawingId: string): string => `sketchbin:cloudVersion:${drawingId}`

const getCachedDrawingId = (userId: string): string | null => {
  try {
    return localStorage.getItem(cloudIdKey(userId))
  } catch {
    return null
  }
}

const setCachedDrawingId = (userId: string, id: string): void => {
  try {
    localStorage.setItem(cloudIdKey(userId), id)
  } catch {
    // Private browsing / storage disabled — the cloud row still works, just re-resolved by query
    // (most-recently-updated) on every reconcile instead of being remembered locally.
  }
}

const getCachedVersion = (drawingId: string): number | null => {
  try {
    const raw = localStorage.getItem(cloudVersionKey(drawingId))
    return raw == null ? null : Number(raw)
  } catch {
    return null
  }
}

const setCachedVersion = (drawingId: string, version: number): void => {
  try {
    localStorage.setItem(cloudVersionKey(drawingId), String(version))
  } catch {
    // Same private-browsing fallback as setCachedDrawingId — sync still works, just re-asks on the
    // next reconcile instead of remembering it was already resolved.
  }
}

const resolveDrawingId = async (userId: string): Promise<string | null> => {
  const cached = getCachedDrawingId(userId)
  if (cached) {
    const { data } = await supabase!.from('drawings').select('id').eq('id', cached).eq('owner_id', userId).is('deleted_at', null).maybeSingle()
    if (data) return data.id
  }
  const { data } = await supabase!
    .from('drawings')
    .select('id')
    .eq('owner_id', userId)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (data) {
    setCachedDrawingId(userId, data.id)
    return data.id
  }
  return null
}

const applyCloudRow = async (row: CloudDrawingRow, userId: string): Promise<void> => {
  // Fetch any images this device doesn't have cached yet *before* swapping the scene in, so the
  // normal local-only image-loading effect in CanvasStage.tsx finds them already in IndexedDB on
  // its very first pass instead of needing its own cloud-aware fallback.
  await ensureImagesAvailableLocally(row.elements, userId)
  const elements: ElementMap = Object.fromEntries(row.elements.map((el) => [el.id, el]))
  useSceneStore.getState().replaceScene(elements, row.element_order, row.canvas_background_color)
  if (row.viewport) useUiStore.getState().setViewport(row.viewport)
  knownVersion = row.version
  setCachedVersion(row.id, row.version)
}

/** Call once per sign-in (see `authStore.ts#onSignedIn`, wired up in `App.tsx`). Decides whether the
 * cloud drawing should replace the local one, be left alone, or needs the user to choose — based on
 * `cloudVersionKey`, never on wall-clock timestamps (see its doc comment for why):
 * - this device has never synced this drawing before:
 *   - local is empty → adopt the cloud drawing outright (nothing to lose).
 *   - local has content too → two independent histories meeting for the first time, ask.
 * - this device has synced before and the cloud version is still the one it last saw → already in
 *   sync, nothing to do.
 * - the cloud version has moved past what this device last saw → another session wrote it since,
 *   ask rather than guess which side should win. */
export const reconcileOnSignIn = async (userId: string): Promise<void> => {
  if (!supabase) return
  knownVersion = null
  const id = await resolveDrawingId(userId)
  if (!id) return

  const { data, error } = await supabase.from('drawings').select('id, elements, element_order, viewport, canvas_background_color, version, updated_at').eq('id', id).maybeSingle()
  if (error || !data) return
  const row = data as CloudDrawingRow

  const cachedVersion = getCachedVersion(row.id)

  if (cachedVersion == null) {
    const scene = useSceneStore.getState()
    if (scene.elementOrder.length === 0) {
      if (row.elements.length > 0) await applyCloudRow(row, userId)
      else {
        knownVersion = row.version
        setCachedVersion(row.id, row.version)
      }
      return
    }
    pendingCloudRow = row
    useUiStore.getState().setDialog('cloud-conflict')
    return
  }

  if (row.version > cachedVersion) {
    pendingCloudRow = row
    useUiStore.getState().setDialog('cloud-conflict')
    return
  }

  knownVersion = row.version
}

/** Read-only peek at which drawing this device currently considers "open," for UI that wants to
 * highlight it (the "My Drawings" dashboard) without needing its own copy of the cache-key logic. */
export const getCurrentDrawingId = (userId: string): string | null => getCachedDrawingId(userId)

/** Points the sync engine at a different drawing — called by `dashboard.ts` after the user opens or
 * creates a drawing from the "My Drawings" dialog, so the next push is gated against *that*
 * drawing's version rather than whatever was previously current. */
export const setCurrentDrawing = (userId: string, drawingId: string, version: number): void => {
  setCachedDrawingId(userId, drawingId)
  setCachedVersion(drawingId, version)
  knownVersion = version
}

export const applyPendingCloudRow = async (): Promise<void> => {
  const userId = useAuthStore.getState().userId
  if (pendingCloudRow && userId) await applyCloudRow(pendingCloudRow, userId)
  pendingCloudRow = null
  useUiStore.getState().setDialog(null)
}

export const dismissPendingCloudRow = (): void => {
  // Remember the cloud row's version as "seen" so the next local push is correctly gated against
  // it (rather than blindly overwriting) and so reconcile doesn't ask again next reload for a cloud
  // version the user already explicitly chose to override — the dialog's own copy says as much
  // ("it will overwrite the cloud copy on the next save").
  if (pendingCloudRow) {
    knownVersion = pendingCloudRow.version
    setCachedVersion(pendingCloudRow.id, pendingCloudRow.version)
  }
  pendingCloudRow = null
  useUiStore.getState().setDialog(null)
}

const pushNow = async (userId: string): Promise<void> => {
  const run = async () => {
    useUiStore.getState().setCloudSyncStatus('syncing')
    const scene = useSceneStore.getState()
    const { viewport } = useUiStore.getState()
    const elementsToSync = scene.elementOrder.map((id) => scene.elements[id]).filter(Boolean)
    const payload = {
      elements: elementsToSync,
      element_order: scene.elementOrder,
      canvas_background_color: scene.canvasBackgroundColor,
      viewport,
    }
    // Fire-and-forget on purpose: an image still mid-upload when the row write below completes
    // isn't a correctness problem (the row doesn't store image bytes, just the `fileId` reference),
    // just a narrow window where another device that pulls this drawing *right now* wouldn't find
    // the image yet — the next push's upload call picks up any that failed or raced, since it isn't
    // gated on this one's completion.
    void uploadImagesForPush(elementsToSync, userId)

    const id = await resolveDrawingId(userId)
    if (!id) {
      const { data, error } = await supabase!.from('drawings').insert({ owner_id: userId, ...payload }).select('id, version').single()
      if (error) throw error
      setCachedDrawingId(userId, data.id)
      knownVersion = data.version
      setCachedVersion(data.id, data.version)
      useUiStore.getState().setCloudSyncStatus('synced')
      return
    }

    let query = supabase!.from('drawings').update(payload).eq('id', id).eq('owner_id', userId)
    if (knownVersion != null) query = query.eq('version', knownVersion)
    const { data, error } = await query.select('version').maybeSingle()
    if (error) throw error
    if (!data) {
      // 0 rows matched: another session wrote a newer version since we last saw it. Don't clobber —
      // surface it and let the next reconcile/manual action sort it out.
      useUiStore.getState().setCloudSyncStatus('conflict')
      return
    }
    knownVersion = data.version
    setCachedVersion(id, data.version)
    useUiStore.getState().setCloudSyncStatus('synced')
  }

  pushInFlight = run().catch((err: unknown) => {
    console.error('Sketchbin: cloud sync failed', err)
    useUiStore.getState().setCloudSyncStatus('error')
  })
  await pushInFlight
  pushInFlight = null
}

/** Debounced cloud push, mirroring `autosave.ts`'s local-IndexedDB debounce — called from the same
 * scene/viewport subscriptions, a no-op whenever cloud sync isn't configured or signed in. A longer
 * delay than the local save (1500ms vs 500ms) because a network round-trip is worth coalescing
 * harder than a local IndexedDB write. */
export const scheduleCloudPush = (): void => {
  if (!isSupabaseConfigured) return
  const auth = useAuthStore.getState()
  if (auth.status !== 'signed-in' || !auth.userId) return
  const userId = auth.userId
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    void (async () => {
      if (pushInFlight) await pushInFlight.catch(() => undefined)
      await pushNow(userId)
    })()
  }, CLOUD_PUSH_DELAY_MS)
}
