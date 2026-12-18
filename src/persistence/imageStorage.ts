import { supabase } from '../lib/supabaseClient'
import type { ImageElement, SketchElement } from '../types/elements'
import { loadFileBlob, saveFileBlob } from './db'

const BUCKET = 'drawing-files'

/** RLS on `storage.objects` for this bucket requires the path's first segment to equal
 * `auth.uid()` (`storage.foldername(name)[1] = auth.uid()`) — see database-schema.md §3. */
const storagePath = (userId: string, fileId: string): string => `${userId}/${fileId}`

/** Tracks fileIds already confirmed uploaded this session, so pushing the same drawing repeatedly
 * (every debounced autosave) doesn't re-upload an unchanged image's bytes every time. Deliberately
 * not persisted anywhere — re-uploading once per fresh session in the worst case is a reasonable
 * trade against the complexity of tracking this durably, and `upsert: true` makes a redundant
 * upload harmless (not a correctness bug, just a wasted round-trip). */
const uploadedThisSession = new Set<string>()

const isImageElement = (el: SketchElement): el is ImageElement => el.type === 'image'

/** Uploads any image blob Supabase doesn't already have, for every image element in `elements` that
 * has a local blob to upload. Called right before a cloud push — a missing local blob (shouldn't
 * normally happen for an element that exists) is silently skipped rather than failing the whole
 * push over one image. */
export const uploadImagesForPush = async (elements: SketchElement[], userId: string): Promise<void> => {
  if (!supabase) return
  const images = elements.filter(isImageElement)
  await Promise.all(
    images.map(async (el) => {
      if (uploadedThisSession.has(el.fileId)) return
      const stored = await loadFileBlob(el.fileId)
      if (!stored) return
      const { error } = await supabase!.storage.from(BUCKET).upload(storagePath(userId, el.fileId), stored.blob, {
        contentType: stored.mimeType,
        upsert: true,
      })
      if (!error) uploadedThisSession.add(el.fileId)
    }),
  )
}

/** Downloads and locally caches (IndexedDB, via `saveFileBlob`) any image referenced by `elements`
 * that this device doesn't already have a local blob for — called right after adopting a cloud
 * drawing's content (sign-in reconcile, or opening a different drawing from the dashboard) so the
 * normal local-image-loading path in `CanvasStage.tsx` finds everything it needs locally once the
 * scene itself is applied, with no separate cloud-aware code needed there. A failed download (e.g.
 * the image was never uploaded by whichever device added it) leaves that element simply unable to
 * render — the same "broken image" placeholder the app already shows for any unknown `fileId`. */
export const ensureImagesAvailableLocally = async (elements: SketchElement[], userId: string): Promise<void> => {
  if (!supabase) return
  const images = elements.filter(isImageElement)
  await Promise.all(
    images.map(async (el) => {
      const existing = await loadFileBlob(el.fileId)
      if (existing) return
      const { data, error } = await supabase!.storage.from(BUCKET).download(storagePath(userId, el.fileId))
      if (error || !data) return
      await saveFileBlob(el.fileId, data, data.type || 'image/png')
    }),
  )
}
