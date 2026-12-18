# Sketchbin — Cloud Sync

`src/persistence/cloudSync.ts`. Entirely additive on top of the existing
local-first IndexedDB autosave (`persistence/autosave.ts`, see
`architecture.md`) — local save keeps working identically whether or not
the user is signed in; cloud sync is a second, independent pipeline that
only activates when signed in.

## 1. Scope decision: one drawing per account, not a multi-drawing store

`public.drawings` (see `database-schema.md`) has no unique constraint on
`owner_id` — the schema was built to support many drawings per user, ready
for a future dashboard. The client, for this pass, only ever keeps **one**:
whichever row is cached locally (`sketchbin:cloudDrawingId:<userId>` in
`localStorage`) or, failing that, the most recently updated row for that
user (`resolveDrawingId`'s fallback query, ordered by
`drawings_owner_updated_idx`).

This mirrors the existing local-only model exactly (`technical-decisions.md`
§9 — "one continuous autosaved scene, not a multi-file manager") rather than
building a multi-drawing UI nobody asked for yet in this pass. The schema
doesn't need to change when that UI does get built later; only the client's
id-resolution logic would.

## 2. Push — `scheduleCloudPush` / `pushNow`

Debounced the same way local autosave is debounced (`autosave.ts`'s
existing scene/viewport subscriptions also call `scheduleCloudPush()` now,
right next to the existing local `schedule()` call — one subscription, two
independent timers), but at 1500ms instead of 500ms: a network round-trip
is worth coalescing harder than a local IndexedDB write.

Optimistic concurrency: the module keeps `knownVersion` (in memory) and
mirrors it into `localStorage` (`cloudVersionKey`, see §4 for why both). A
push either:

- **inserts** (no drawing id resolved yet — first ever cloud save for this
  account) and remembers the new row's id + starting version, or
- **updates**, gated with `.eq('version', knownVersion)` when a known
  version exists. Zero rows affected means another session wrote a newer
  version since this one last saw it — surfaced as `cloudSyncStatus:
  'conflict'` rather than silently overwritten.

`uiStore.cloudSyncStatus` (`'idle' | 'syncing' | 'synced' | 'error' |
'conflict'`) is reported separately from the existing local `saveStatus` —
a signed-in user can have "saved locally, cloud sync failed" (bad network)
or the reverse, and merging both into one status would hide that distinction.
`SaveStatusIndicator` renders both side by side when signed in.

## 3. A real duplicate-push bug this testing caught

Pushing a single real change (drawing one rectangle) was observed bumping
the cloud `version` by 2, and reloading the page with *zero* local changes
was observed bumping it again — both confirmed directly against the live
Supabase project's `version`/`updated_at` columns via SQL, not inferred from
the UI alone. Root cause: the exact same StrictMode double-invoke class of
bug documented in `authentication.md` §4, but in `App.tsx`'s *autosave*
effect this time:

```tsx
useEffect(() => {
  let stopAutosave: (() => void) | undefined
  restoreSceneFromDb().finally(() => {
    stopAutosave = startAutosave()   // assigned only once the async restore settles
    setReady(true)
  })
  return () => stopAutosave?.()      // runs immediately on StrictMode's first cleanup —
                                      // stopAutosave is still undefined at that point
}, [])
```

StrictMode's dev-only mount → cleanup → mount means the *first* mount's
cleanup fires **before** its own `restoreSceneFromDb().finally(...)` has had
a chance to run (that promise is still pending) — so `stopAutosave` is
`undefined` when cleanup calls `stopAutosave?.()`, a silent no-op. The first
mount's async work then completes *anyway*, calling `startAutosave()` and
leaking a subscription nothing ever unsubscribes. The second mount does the
same thing cleanly, leaving two live subscriptions permanently watching the
same stores — every real scene change fires both.

Fixed with a `cancelled` flag, the standard pattern for "ignore this async
work if we've already unmounted":

```tsx
useEffect(() => {
  let cancelled = false
  let stopAutosave: (() => void) | undefined
  restoreSceneFromDb().finally(() => {
    if (cancelled) return
    stopAutosave = startAutosave()
    setReady(true)
  })
  return () => {
    cancelled = true
    stopAutosave?.()
  }
}, [])
```

Verified fixed by direct SQL inspection after the fix: drawing one rectangle
moved `version` by exactly 1, and reloading with no changes moved it by
exactly 0 — see `progress.md`'s Priority 3 entry for the full before/after
testing trail.

## 4. Reconcile on sign-in — why versions, not timestamps

`reconcileOnSignIn(userId)` runs once per sign-in (including a session
restored on page load — see `authentication.md` §2). It decides whether to
adopt the cloud drawing, leave the local one alone, or ask, and it does this
by comparing **versions it has actually seen**, not wall-clock timestamps.

An earlier version compared the cloud row's `updated_at` against the local
IndexedDB scene's own `updatedAt`, reasoning "whichever was saved more
recently wins." This was wrong, and live testing surfaced it immediately:
after making one edit, reloading the page showed a "newer drawing in the
cloud" conflict dialog *every single time*, even with zero actual
divergence. The reason: local autosave (500ms debounce) and cloud push
(1500ms debounce) are two independent pipelines persisting the *same*
source of truth at different speeds. The cloud write for a given edit
reliably finishes *after* the local write for that same edit, so comparing
their timestamps makes the cloud look "newer" almost every time, regardless
of whether anything actually diverged.

The fix: track the last cloud `version` this specific browser has actually
synced (pushed or pulled), persisted in `localStorage` per drawing id
(`cloudVersionKey`, surviving reloads — `knownVersion` alone, in-memory
only, isn't enough). Reconcile logic becomes:

- No cloud row yet → nothing to do; the next local edit creates one.
- This device has never synced this drawing (`cachedVersion == null`):
  - local is empty → adopt the cloud drawing outright, nothing to lose.
  - local has content too → two independent histories meeting for the
    first time — ask (`cloud-conflict` dialog), there's no safe default.
- `cloud.version > cachedVersion` → another session wrote a version this
  device has never seen — ask.
- Otherwise (`cloud.version <= cachedVersion`) → already in sync (or this
  device is ahead of what it last confirmed), nothing to do.

This only asks when there's a *real* version gap — a genuine "someone else
changed this" situation — never as an artifact of two autosave pipelines
finishing at different speeds. Verified live: an edit that created a version
gap correctly triggered the dialog once; after resolving it, reloading
repeatedly with no further edits raised it zero more times.

## 5. The conflict dialog

`dialog: 'cloud-conflict'` (`DialogHost.tsx`), backed by `pendingCloudRow`
(module-local to `cloudSync.ts`, not store state — it's transient hand-off
data for exactly one dialog interaction, not something any other part of
the app needs to read).

- **"Load cloud version"** (`applyPendingCloudRow`) — replaces the local
  scene/viewport with the cloud row's and remembers its version.
- **"Keep this one"** (`dismissPendingCloudRow`) — leaves local untouched
  but still remembers the cloud row's version as "seen," so the next local
  edit's push is correctly gated against it instead of blindly colliding,
  and so reconcile doesn't ask again on the next reload for a version the
  user already explicitly chose to override (the dialog's own copy says as
  much: "it will overwrite the cloud copy on the next save").

## 6. Tested live, end to end

Using the real Supabase project (`vealqjouwmrqmfwmmkou`), not assumed:
draw a shape while signed in → confirmed via direct SQL that the cloud row's
`version` incremented by exactly 1 and its `elements` column contained the
right element. Then, to test the pull path honestly as a fresh-device
scenario: signed out (so no accidental push could fire), cleared local
IndexedDB and the `localStorage` sync-cache keys, reloaded, signed back in
— the rectangle reappeared automatically, pulled from the cloud onto a
genuinely empty local scene, with no conflict dialog (correctly, since local
was empty). `cloudSyncStatus` showed `'synced'` throughout; no console
errors.

**Not built in this pass**: multi-drawing dashboard, cloud storage for
`ImageElement` file blobs (the `drawing-files` bucket exists and its RLS
is verified correct — see `database-schema.md` §3 — but nothing uploads to
it yet), and real-time collaboration (Priority 5, a different mission phase
entirely).
