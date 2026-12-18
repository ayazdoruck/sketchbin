import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in'

interface AuthState {
  status: AuthStatus
  userId: string | null
  email: string | null
  displayName: string | null
  /** Last sign-in/sign-up error, surfaced by AuthScreen. Cleared on every new attempt. */
  error: string | null

  /** Returns an unsubscribe function. Must be called from `App.tsx`'s cleanup — without it, React
   * StrictMode's dev-only double-invoke (mount → cleanup → mount) would leave the *first* mount's
   * `onAuthStateChange` listener permanently registered (since nothing ever unsubscribed it),
   * leaking a duplicate listener that double-fires `onSignedIn` and everything downstream of it on
   * every subsequent auth event for the rest of the session. */
  init: () => () => void
  /** Resolves `awaitingEmailConfirmation: true` when Supabase is waiting on an email-confirmation
   * click (no session yet) — returned rather than stored on this global store, so the caller (an
   * AuthDialogContent instance) can hold it as local state that naturally resets when the dialog
   * closes and reopens, instead of a global flag that would otherwise leak stale "check your email"
   * UI into the next unrelated open of the dialog. */
  signUpWithPassword: (email: string, password: string) => Promise<{ awaitingEmailConfirmation: boolean }>
  signInWithPassword: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
  /** Called once per sign-in transition (fresh sign-in or a restored session on page load) — see
   * `App.tsx`, which wires this to `cloudSync.ts#reconcileOnSignIn` without authStore needing to
   * import cloudSync itself (keeps the dependency one-directional). */
  onSignedIn: ((userId: string) => void) | null
  setOnSignedIn: (handler: (userId: string) => void) => void
}

const applySession = (set: (patch: Partial<AuthState>) => void, session: Session | null) => {
  if (!session?.user) {
    set({ status: 'signed-out', userId: null, email: null, displayName: null })
    return
  }
  set({ status: 'signed-in', userId: session.user.id, email: session.user.email ?? null })
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: isSupabaseConfigured ? 'loading' : 'signed-out',
  userId: null,
  email: null,
  displayName: null,
  error: null,
  onSignedIn: null,
  setOnSignedIn: (handler) => set({ onSignedIn: handler }),

  init: () => {
    if (!supabase) return () => {}
    let lastUserId: string | null = null
    let cancelled = false

    const handleSession = (session: Session | null) => {
      if (cancelled) return
      const wasSignedIn = lastUserId !== null
      applySession(set, session)
      const nextUserId = session?.user?.id ?? null
      if (nextUserId && nextUserId !== lastUserId && !wasSignedIn) {
        get().onSignedIn?.(nextUserId)
      }
      lastUserId = nextUserId
      if (nextUserId) {
        void supabase!
          .from('profiles')
          .select('display_name')
          .eq('id', nextUserId)
          .maybeSingle()
          .then(({ data }) => {
            if (!cancelled && data?.display_name) set({ displayName: data.display_name })
          })
      }
    }

    supabase.auth.getSession().then(({ data }) => handleSession(data.session))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => handleSession(session))

    return () => {
      cancelled = true
      subscription.unsubscribe()
    }
  },

  signUpWithPassword: async (email, password) => {
    if (!supabase) return { awaitingEmailConfirmation: false }
    set({ error: null })
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) {
      set({ error: error.message })
      return { awaitingEmailConfirmation: false }
    }
    // Email confirmation enabled: signUp succeeds but returns no session until the user clicks
    // the confirmation link. Confirmation disabled: a session comes back immediately and
    // onAuthStateChange (wired in init()) picks it up on its own.
    return { awaitingEmailConfirmation: Boolean(data.user && !data.session) }
  },

  signInWithPassword: async (email, password) => {
    if (!supabase) return
    set({ error: null })
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) set({ error: error.message })
  },

  signOut: async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  },

  clearError: () => set({ error: null }),
}))
