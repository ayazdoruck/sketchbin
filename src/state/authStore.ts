import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in'

interface AuthState {
  status: AuthStatus
  userId: string | null
  email: string | null
  displayName: string | null
  avatarUrl: string | null
  /** True once Supabase's password-recovery link has been clicked and its (temporary) session
   * lands back in this app — see `requestPasswordReset`/`updatePassword` and
   * `components/Auth/AuthDialogContent.tsx`, which shows a mandatory "set a new password" form
   * instead of the normal sign-in/sign-up form while this is true. */
  isPasswordRecovery: boolean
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
  /** Sends Supabase's password-reset email. The link it contains redirects back to this app's own
   * origin (`redirectTo`) — that origin must be allow-listed in the Supabase project's Authentication
   * > URL Configuration for the redirect to actually land here instead of erroring; the reset email
   * itself sends regardless of that configuration. */
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>
  /** Only meaningful while `isPasswordRecovery` is true (a real session from the recovery link is
   * required — Supabase's `updateUser` call fails otherwise). Clears `isPasswordRecovery` on success. */
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>
  updateProfile: (patch: { displayName?: string; avatarUrl?: string }) => Promise<{ error: string | null }>
  /** Called once per sign-in transition (fresh sign-in or a restored session on page load) — see
   * `App.tsx`, which wires this to `cloudSync.ts#reconcileOnSignIn` without authStore needing to
   * import cloudSync itself (keeps the dependency one-directional). */
  onSignedIn: ((userId: string) => void) | null
  setOnSignedIn: (handler: (userId: string) => void) => void
}

const applySession = (set: (patch: Partial<AuthState>) => void, session: Session | null) => {
  if (!session?.user) {
    set({ status: 'signed-out', userId: null, email: null, displayName: null, avatarUrl: null })
    return
  }
  set({ status: 'signed-in', userId: session.user.id, email: session.user.email ?? null })
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: isSupabaseConfigured ? 'loading' : 'signed-out',
  userId: null,
  email: null,
  displayName: null,
  avatarUrl: null,
  isPasswordRecovery: false,
  error: null,
  onSignedIn: null,
  setOnSignedIn: (handler) => set({ onSignedIn: handler }),

  init: () => {
    if (!supabase) return () => {}
    let lastUserId: string | null = null
    let cancelled = false

    const handleSession = (event: string, session: Session | null) => {
      if (cancelled) return
      if (event === 'PASSWORD_RECOVERY') set({ isPasswordRecovery: true })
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
          .select('display_name, avatar_url')
          .eq('id', nextUserId)
          .maybeSingle()
          .then(({ data }) => {
            if (cancelled) return
            if (data?.display_name) set({ displayName: data.display_name })
            if (data?.avatar_url) set({ avatarUrl: data.avatar_url })
          })
      }
    }

    supabase.auth.getSession().then(({ data }) => handleSession('INITIAL_SESSION', data.session))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => handleSession(event, session))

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

  requestPasswordReset: async (email) => {
    if (!supabase) return { error: null }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    return { error: error?.message ?? null }
  },

  updatePassword: async (newPassword) => {
    if (!supabase) return { error: null }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (!error) set({ isPasswordRecovery: false })
    return { error: error?.message ?? null }
  },

  updateProfile: async (patch) => {
    if (!supabase || !get().userId) return { error: null }
    const row: { display_name?: string; avatar_url?: string } = {}
    if (patch.displayName !== undefined) row.display_name = patch.displayName
    if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl
    const { error } = await supabase.from('profiles').update(row).eq('id', get().userId!)
    if (error) return { error: error.message }
    if (patch.displayName !== undefined) set({ displayName: patch.displayName })
    if (patch.avatarUrl !== undefined) set({ avatarUrl: patch.avatarUrl })
    return { error: null }
  },

  clearError: () => set({ error: null }),
}))
