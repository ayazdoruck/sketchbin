# Sketchbin — Authentication

Backend: Supabase Auth, email/password only (Google sign-in is not wired up
— it needs separate OAuth credentials the user hasn't provided yet; see
`progress.md`'s Priority 3 entry). Entirely optional: the app is fully
functional with zero `.env` configuration (see `lib/supabaseClient.ts`) and
with an `.env` present but the user never signing in — accounts exist to
unlock cloud sync, not to gate the drawing surface.

## 1. Configuration

`src/lib/supabaseClient.ts` reads `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` from the environment (`.env`, never
committed — see `.env.example` for the placeholder shape) and exports:

- `isSupabaseConfigured: boolean` — true only if both vars are present.
- `supabase: SupabaseClient | null` — null when not configured.

Every caller checks `isSupabaseConfigured`/`supabase` before touching either,
so a clone of this repo with no `.env` degrades to local-only instead of
crashing at import time or showing a broken "Sign in" button that goes
nowhere.

## 2. State — `src/state/authStore.ts`

A small Zustand store, independent of `sceneStore`/`uiStore`:

| Field | Meaning |
|---|---|
| `status` | `'loading' \| 'signed-out' \| 'signed-in'` — `'loading'` only while Supabase is configured and the initial session hasn't resolved yet; immediately `'signed-out'` if unconfigured |
| `userId`, `email`, `displayName` | populated once signed in (`displayName` is a best-effort async fetch from `profiles`, not blocking) |
| `error` | last sign-in/sign-up error message, cleared on every new attempt |

`init()` wires up both halves of session handling — `supabase.auth.
getSession()` for the session already on disk (page reload/returning
visitor) and `supabase.auth.onAuthStateChange(...)` for everything that
happens afterward (sign-in, sign-out, token refresh, cross-tab sync via
Supabase's own storage-event listener). It **returns an unsubscribe
function**, which matters more than it looks — see §4.

`onSignedIn` is a settable callback (`setOnSignedIn`), called once per
transition into `'signed-in'` (a fresh sign-in, or a restored session on
page load — both are "this app instance just became signed in" from its own
point of view). `App.tsx` wires this to `cloudSync.ts#reconcileOnSignIn`
rather than `authStore` importing `cloudSync` directly, keeping the
dependency one-directional (`cloudSync` → `authStore`, never the reverse).

## 3. UI — `components/Auth/AuthDialogContent.tsx`

Rendered inside the existing shared `Dialog` shell (`DialogHost.tsx`,
`dialog === 'auth'`) rather than as a one-off modal implementation — reached
only via an explicit "Sign in / Create account" action in the StatusBar menu
and the command palette, never a gate. A mode toggle switches between
Sign in and Create account; on sign-up, Supabase's default (and safer)
behavior is to require email confirmation before issuing a session, so the
form shows a "Check your email" state instead of silently appearing to
succeed.

That pending-confirmation flag is **local component state**
(`awaitingEmailConfirmation`, returned by `signUpWithPassword` rather than
stored on the global `authStore`) — an earlier version stored it globally
and it leaked: closing the dialog and reopening it later (for an unrelated
sign-in) showed a stale "Check your email" screen with an empty email,
because the global flag was never reset anywhere except a fresh sign-up
call. Local state fixes this for free — it resets to its initial value every
time the dialog component remounts. Caught via live testing against the
real Supabase project, not a hypothetical.

## 4. A real StrictMode bug this testing caught

React's StrictMode double-invokes effects in development (mount → cleanup →
mount) specifically to catch exactly this class of bug. The auth-init effect
originally looked like:

```tsx
useEffect(() => {
  useAuthStore.getState().setOnSignedIn(...)
  useAuthStore.getState().init()   // no return value captured
}, [])
```

`init()` registered a `supabase.auth.onAuthStateChange` listener with no way
to unsubscribe it. Under StrictMode's double-invoke, the *first* mount's
listener was never torn down (there was nothing to call), so after the
second mount there were **two** live listeners — meaning `onSignedIn`
(and everything downstream of it: `reconcileOnSignIn`, cloud pushes) fired
twice for every single auth event. In production this wouldn't occur
(StrictMode's double-invoke is dev-only), but it made local dev testing
deeply confusing — the cloud drawing's `version` was seen jumping by 2 on
reloads where nothing had actually changed.

Fixed by having `init()` return an unsubscribe function
(`subscription.unsubscribe()` plus a `cancelled` guard so an in-flight
`getSession()`/profile fetch can't call back into state after cleanup), and
by actually capturing and returning it from the effect:

```tsx
useEffect(() => {
  useAuthStore.getState().setOnSignedIn(...)
  return useAuthStore.getState().init()
}, [])
```

The sibling autosave effect in `App.tsx` had the *same* class of bug for a
different reason — see `cloud-sync.md` §3 for that half of the story, since
it's really one bug with two symptoms.

## 5. What was and wasn't tested live

Tested against the real Supabase project (not assumed from reading the
code): sign-up (confirmed a real `auth.users` row and auto-created
`profiles` row appear), the "check your email" UI, sign-in correctly
rejected with Supabase's own "Email not confirmed" error for an unconfirmed
account, sign-in succeeding after the user manually clicked the real
confirmation email and confirmed it was done, and session persistence
across a page reload (the restored session carries `userId`/`email`
correctly without re-entering credentials).

**Not tested**: Google/OAuth sign-in (not implemented — no credentials
provided), and an *invalid*-password sign-in error path specifically
(the unconfirmed-account error path was tested instead, which exercises the
same error-rendering code; a wrong-password attempt would route through the
identical `signInWithPassword` → `set({ error: ... })` → `AuthDialogContent`
render path, just with the message text Supabase returns for that case —
not re-tested as a separate case given the shared, already-verified code
path).

## 6. Password reset

"Forgot password?" (sign-in form, `AuthDialogContent`) switches to a
dedicated `mode: 'reset'` — email only, calling
`authStore.ts#requestPasswordReset`, which wraps
`supabase.auth.resetPasswordForEmail(email, { redirectTo:
window.location.origin })`. The email Supabase sends contains a link back to
that `redirectTo` origin with a recovery token; **that origin must be
allow-listed in the Supabase project's Authentication > URL Configuration**
for the redirect to actually land here rather than erroring — the reset
email itself sends regardless of that configuration, so this pass's
`requestPasswordReset` call was verified to succeed (no error, "check your
email" shown) even though the redirect target isn't configured yet (see
`progress.md`'s Priority 3 entries for the outstanding dashboard-config
note).

Clicking the link lands back on the app with a temporary recovery session;
`supabase.auth.onAuthStateChange` fires a `'PASSWORD_RECOVERY'` event, which
`authStore.ts#init` turns into `isPasswordRecovery: true`. A small effect in
`App.tsx` forces the sign-in dialog open whenever that flips true — there's
no other reasonable place for a recovery link to land — and
`AuthDialogContent` checks `isPasswordRecovery` *before* its normal mode
switch, replacing the whole form with a single "set a new password" field
that calls `authStore.ts#updatePassword` (`supabase.auth.updateUser({
password })`), clearing `isPasswordRecovery` on success.

**Tested**: `requestPasswordReset` against the real project (succeeds,
"check your email" shown, no console errors). The recovery-landing UI path
(forced dialog open, "set a new password" form) was verified by directly
setting `isPasswordRecovery: true` on the live store via the dev hook
(`window.__sketchbinDev.auth.setState(...)`) rather than by actually
clicking a real recovery email link — same category of gap as email
confirmation's redirect target, gated on the Supabase dashboard's URL
Configuration the user hasn't finished yet. **Not tested**: the full
click-through (real email → real redirect → `updatePassword` actually
changing the account's password) — that requires the redirect URL
configuration to be in place first.

## 7. Profile editing

A "Profile" dialog (signed-in only — `components/Auth/
ProfileDialogContent.tsx`), reachable from the app menu and command
palette, edits the `profiles` row's `display_name` and `avatar_url` via
`authStore.ts#updateProfile`. Avatar is a plain URL text field, not an
upload — building upload infrastructure (and deciding which storage bucket
and path convention to use for it) just for a profile picture wasn't worth
it alongside the drawing-file cloud storage this same mission pass already
needed to build for a different reason; a user who wants a custom avatar
pastes a link to one they host elsewhere.

**Tested** against the real project: updated both fields through the actual
dialog UI, confirmed via direct SQL that the `profiles` row's
`display_name`/`avatar_url`/`updated_at` all changed correctly.
