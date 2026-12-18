# Sketchbin — Cloud Sync

`src/persistence/cloudSync.ts`. Entirely additive on top of the existing
local-first IndexedDB autosave (`persistence/autosave.ts`, see
`architecture.md`) — local save keeps working identically whether or not
the user is signed in; cloud sync is a second, independent pipeline that
only activates when signed in.

## 1. "The current drawing": one id per device, many drawings per account

`public.drawings` (see `database-schema.md`) has no unique constraint on
`owner_id` — the schema was built to support many drawings per user from the
start. An earlier pass of this client only ever kept one; a later pass
added the "My Drawings" dashboard (`persistence/dashboard.ts`), so now there
can genuinely be many — but `cloudSync.ts` itself still only tracks **one
id at a time**: whichever drawing *this device* currently has open, cached
in `localStorage` (`sketchbin:cloudDrawingId:<userId>`) or, failing that
(first sign-in on a device, nothing cached yet), the most recently updated
row for that user (`resolveDrawingId`'s fallback query, ordered by
`drawings_owner_updated_idx`).

`setCurrentDrawing(userId, drawingId, version)` is how the dashboard
repoints this device at a *different* row — opening or creating a drawing
from "My Drawings" calls it after loading that row's content, so the next
push gates against the newly-opened drawing's version, not whatever was
open before. Switching away from a drawing never touches its cloud row —
it's left exactly as last synced; "current" is purely a per-device pointer,
not a statement about which drawing is somehow the "real" one. See §8 for
the dashboard itself.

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

**Not built in this pass**: real-time collaboration (Priority 5, a
different mission phase entirely). The multi-drawing dashboard and cloud
image storage noted as missing here in an earlier version of this document
are now built — see §7 and §8 below.

## 7. Cloud image storage — `persistence/imageStorage.ts`

Local IndexedDB (`persistence/db.ts`'s `files` store) stays the source of
truth for whichever device actually added an image — nothing changes about
how `ImageElement`s work when signed out, or on the device that imported
the image. Cloud storage exists to get that image's bytes to a *different*
device that pulls the same drawing, using the `drawing-files` bucket whose
RLS already required exactly this path shape (see `database-schema.md` §3):
`<user-id>/<fileId>`.

**On push** (`uploadImagesForPush`, called from `pushNow` right alongside
building the row payload, fire-and-forget — not awaited before the row
write, since the row only stores the `fileId` reference, not image bytes,
so a slow upload is never a correctness blocker for the push itself): for
every image element in the pushed scene, load its blob from local
IndexedDB and upload it with `upsert: true`. An in-memory
`uploadedThisSession` set skips re-uploading a `fileId` already confirmed
uploaded this session — not persisted anywhere, so a fresh page load
re-uploads once more in the worst case, which `upsert: true` makes
harmless (a wasted round-trip, not a bug).

**On pull** (`ensureImagesAvailableLocally`, called from both
`cloudSync.ts#applyCloudRow` and `dashboard.ts#openDrawing`, *before* the
scene itself is replaced): for every image element in the row being
adopted, check local IndexedDB first; only download from the bucket if
this device doesn't already have that `fileId`'s blob. Downloaded blobs are
cached locally via the same `saveFileBlob` local import already uses — this
is the key design choice that kept `CanvasStage.tsx`'s existing
local-only image-loading effect completely untouched: by the time the scene
swap actually happens and that effect re-runs, every image it needs is
already sitting in IndexedDB, so it never needs its own cloud-aware
fallback path.

A failed download (the image was never uploaded by whichever device added
it, or the fetch fails) leaves that element simply unable to render — the
same "broken image" placeholder the app already shows for any unresolvable
`fileId`, not a new failure mode.

**Tested** against the real project: created an image element locally
(canvas-drawn test PNG via `canvas.toBlob`, not a real file picker — the
picker itself is unchanged, pre-existing functionality outside this
feature's scope), confirmed via direct SQL against `storage.objects` that
the blob uploaded to exactly `<user-id>/<fileId>` with the correct
mimetype and byte size. Then, the same honest fresh-device simulation
already established for drawing content: signed out, cleared local
IndexedDB (including the `files` store this time) and the sync-cache
`localStorage` keys, reloaded, signed back in — the image reappeared
automatically, and a direct `loadFileBlob` call confirmed it was now
genuinely cached in local IndexedDB (same `fileId`, same byte size as the
original), not just rendered from some in-memory artifact of the test. No
console errors.

## 8. Multi-drawing dashboard — `persistence/dashboard.ts`

"My Drawings" (`components/Dashboard/DashboardDialogContent.tsx`, signed-in
only — app menu and command palette) is the first UI to actually list more
than the one drawing §1 describes each device as tracking. Every operation
reuses pieces `cloudSync.ts` already had: opening or creating a drawing
calls `setCurrentDrawing` to repoint this device, exactly like reconcile
already repoints `knownVersion` after adopting a cloud row.

- **List**: every non-deleted row owned by the user, most recently updated
  first (`drawings_owner_updated_idx` again).
- **Open**: fetches the target row, runs it through the *same*
  `ensureImagesAvailableLocally` step §7 describes, replaces the local
  scene, then calls `setCurrentDrawing`. The drawing that was open before
  is untouched — it's already fully synced, switching away from it loses
  nothing.
- **New**: inserts an empty row, clears the local scene the same way
  "Clear canvas" does (without the confirmation — this doesn't delete
  anything, the previous drawing's cloud row is still there), repoints via
  `setCurrentDrawing`.
- **Rename**: a plain `UPDATE ... SET title`.
- **Delete**: soft (`deleted_at`), matching every other query's
  `is('deleted_at', null)` filter — consistent with `drawings`' existing
  soft-delete column, not a new convention.

**A real bug caught by actually using the feature, not just reading the
code**: the dashboard's title field was an uncontrolled `<input
defaultValue={drawing.title}>`. Testing the rename flow by calling the
DOM's `.blur()` method directly (rather than a real click-elsewhere) didn't
trigger React's synthetic `onBlur` the way an actual user interaction does
— which looked, at first, like the whole rename feature was silently
broken. Switching to a real interaction (clicking a different element)
proved the feature itself worked correctly; the test technique had been
the flaw, not the code. That investigation surfaced a real, separate
issue worth fixing anyway: because the input was uncontrolled, if a rename
*did* genuinely fail (a network error, say), the input would keep showing
the failed new text after the follow-up refetch, silently implying success
that never happened. Fixed by keying the input on
`` `${drawing.id}-${drawing.title}` `` so it remounts (resetting
`defaultValue`) whenever the server-confirmed title actually changes,
and by having `renameDrawing` return `{ error }` so the component can
surface a failure via `setStatusMessage` instead of swallowing it.

**Tested** against the real project, through the actual dashboard UI (not
just the underlying functions): created a new drawing and confirmed the
canvas cleared and the old drawing's content (verified via SQL) was
untouched; drew in the new one and confirmed via SQL it synced to the
*new* row's id, not the old one; renamed a drawing through the real input
and confirmed via SQL the title persisted; opened a different drawing from
the list and confirmed its content (a previously-drawn star) reappeared on
canvas; deleted a drawing and confirmed via SQL it was soft-deleted
(`deleted_at` set, row still present) and disappeared from the list. No
console errors throughout.
