# Sketchbin — Database Schema

Backend: Supabase (hosted Postgres + Auth + Storage). Project `sketchbin`,
region `eu-central-1` (Frankfurt), id `vealqjouwmrqmfwmmkou`. Provisioned by
the user outside this codebase — this document describes the schema as it
actually exists in that project (verified directly via the Supabase MCP
tools before any client code was written against it), not a schema this
session designed from scratch.

## 1. `public.profiles`

One row per user, id-linked 1:1 to `auth.users`.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | PK, FK → `auth.users.id` |
| `display_name` | `text`, nullable | ≤ 80 chars (check constraint) |
| `avatar_url` | `text`, nullable | |
| `created_at`, `updated_at` | `timestamptz` | `updated_at` auto-bumped by the `profiles_set_updated_at` trigger |

Auto-created by the `on_auth_user_created` trigger on `auth.users` (function
`handle_new_user`), which seeds `display_name`/`avatar_url` from
`raw_user_meta_data` if present (OAuth providers populate this; email/
password sign-up leaves it null). The client never inserts into this table
directly — only reads it (`authStore.ts`) and could write to it later for a
profile-editing feature, which isn't built yet.

**RLS**: a user can `SELECT`/`UPDATE` only their own row (`auth.uid() = id`).
No `INSERT`/`DELETE` policy exists for normal users — rows are created only
by the trigger, as `auth.users` rows are created.

## 2. `public.drawings`

One row per saved drawing. The schema supports many drawings per user (no
unique constraint on `owner_id`) even though the client currently only ever
keeps one — see `cloud-sync.md` §1 for why that's a deliberate, scoped
decision rather than a schema limitation.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid`, default `gen_random_uuid()` | PK |
| `owner_id` | `uuid`, default `auth.uid()` | FK → `auth.users.id` |
| `title` | `text`, default `'Untitled'` | ≤ 200 chars |
| `elements` | `jsonb`, default `'[]'` | array of `SketchElement` objects — the exact same shape `persistence/exportImport.ts#exportToJson` already produces for local `.sketchbin.json` export, not a separate cloud-specific format |
| `element_order` | `jsonb`, default `'[]'` | array of element ids |
| `viewport` | `jsonb`, nullable | `{ scrollX, scrollY, zoom }` |
| `canvas_background_color` | `text`, default `'transparent'` | |
| `thumbnail_path` | `text`, nullable | reserved for a future dashboard; unused by this pass |
| `version` | `integer`, default `1` | see below |
| `deleted_at` | `timestamptz`, nullable | soft delete; every client query filters `is('deleted_at', null)` |
| `created_at`, `updated_at` | `timestamptz` | |

Index: `drawings_owner_updated_idx` on `(owner_id, updated_at desc)` — exactly
the shape the client's "most recently updated drawing for this user" lookup
needs (`cloudSync.ts#resolveDrawingId`'s fallback path).

**Version bump trigger** (`drawings_bump_version`, `BEFORE UPDATE`):

```sql
new.version = old.version + 1;
new.updated_at = now();
new.created_at = old.created_at;
new.owner_id = old.owner_id;
```

The server — not the client — owns `version`, `updated_at`, `created_at`,
and `owner_id` on every update; a client can't accidentally (or maliciously)
overwrite any of them. This is also what makes optimistic-concurrency
conflict detection possible: the client gates its `UPDATE` on
`.eq('version', <last known value>)`, and a 0-row result means someone else
changed it first. See `cloud-sync.md` §2 for how that's actually used.

**RLS**: full CRUD, always scoped to `auth.uid() = owner_id` — a user can
only see, create, update, or delete their own drawings.

## 3. Storage — `drawing-files` bucket

| Setting | Value |
|---|---|
| Public | No (private) |
| File size limit | 10 MB |
| Allowed MIME types | `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `image/svg+xml` |

**RLS** (on `storage.objects`, scoped to this bucket): a user may
`SELECT`/`INSERT`/`UPDATE`/`DELETE` only objects whose path's first segment
equals their own `auth.uid()` — i.e. every uploaded file must live at
`<user-id>/...`. Wired up to the client (`persistence/imageStorage.ts`):
`ImageElement`s are still stored primarily in local IndexedDB
(`persistence/db.ts`'s `files` store) — that stays the source of truth for
the device that created them — but a signed-in push also uploads each
image's blob to this bucket at `<user-id>/<fileId>`, and pulling a cloud
drawing downloads and locally caches any image blob the receiving device
doesn't already have. See `cloud-sync.md` §7 for the full design and what
was tested.

## 4. What the client never does

- Never mutates `auth.users` directly (sign-up/sign-in/sign-out go through
  `supabase.auth.*`, which is the only sanctioned path).
- Never reads or writes another user's rows — not because the client is
  careful, but because RLS makes it impossible regardless of client code.
- Never trusts `version`/`updated_at`/`created_at`/`owner_id` values it
  sends on an `UPDATE` — the trigger overwrites all four server-side.
