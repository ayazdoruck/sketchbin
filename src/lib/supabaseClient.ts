import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * Accounts/cloud sync are entirely optional — the app is fully functional offline with no `.env`
 * file at all (see `.env.example`). Every caller must check this before touching `supabase` so a
 * clone without Supabase configured degrades to local-only instead of crashing at import time.
 */
export const isSupabaseConfigured = Boolean(url && publishableKey)

export const supabase: SupabaseClient | null = isSupabaseConfigured ? createClient(url!, publishableKey!) : null
