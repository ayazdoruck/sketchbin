import { supabase } from '../lib/supabaseClient'
import { useSceneStore } from '../state/sceneStore'
import { useUiStore } from '../state/uiStore'
import type { ElementMap, SketchElement } from '../types/elements'
import { setCurrentDrawing } from './cloudSync'
import { ensureImagesAvailableLocally } from './imageStorage'

export interface DrawingSummary {
  id: string
  title: string
  updated_at: string
}

/** Every drawing owned by `userId`, most recently updated first — the same `drawings_owner_updated_idx`
 * index `cloudSync.ts`'s own fallback lookup already relies on. Soft-deleted rows are excluded. */
export const listMyDrawings = async (userId: string): Promise<DrawingSummary[]> => {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('drawings')
    .select('id, title, updated_at')
    .eq('owner_id', userId)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
  if (error || !data) return []
  return data
}

/** Replaces the local scene with `drawingId`'s content and points the sync engine at it (see
 * `cloudSync.ts#setCurrentDrawing`) — the drawing that was open before this call keeps its own
 * already-synced cloud row untouched; this only changes which row *this device* is now pointed at. */
export const openDrawing = async (userId: string, drawingId: string): Promise<void> => {
  if (!supabase) return
  const { data, error } = await supabase
    .from('drawings')
    .select('id, elements, element_order, viewport, canvas_background_color, version')
    .eq('id', drawingId)
    .eq('owner_id', userId)
    .maybeSingle()
  if (error || !data) return
  const rowElements = data.elements as SketchElement[]
  await ensureImagesAvailableLocally(rowElements, userId)
  const elements: ElementMap = Object.fromEntries(rowElements.map((el) => [el.id, el]))
  useSceneStore.getState().replaceScene(elements, data.element_order, data.canvas_background_color)
  if (data.viewport) useUiStore.getState().setViewport(data.viewport)
  setCurrentDrawing(userId, data.id, data.version)
}

/** Creates a new empty cloud drawing and switches to it — the local scene is cleared the same way
 * "Clear canvas" clears it, just without the confirmation (this doesn't touch the *previous*
 * drawing's cloud row, so nothing is actually lost; the old drawing is still there, just no longer
 * the one open here). */
export const createNewDrawing = async (userId: string): Promise<string | null> => {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('drawings')
    .insert({ owner_id: userId, title: 'Untitled', elements: [], element_order: [] })
    .select('id, version')
    .single()
  if (error || !data) return null
  useSceneStore.getState().replaceScene({}, [], 'transparent')
  setCurrentDrawing(userId, data.id, data.version)
  return data.id
}

export const renameDrawing = async (drawingId: string, title: string): Promise<{ error: string | null }> => {
  if (!supabase) return { error: null }
  const { error } = await supabase.from('drawings').update({ title }).eq('id', drawingId)
  return { error: error?.message ?? null }
}

/** Soft delete — `deleted_at`, matching every other query's `is('deleted_at', null)` filter. */
export const deleteDrawing = async (drawingId: string): Promise<void> => {
  if (!supabase) return
  await supabase.from('drawings').update({ deleted_at: new Date().toISOString() }).eq('id', drawingId)
}
