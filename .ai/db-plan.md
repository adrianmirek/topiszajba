# Database Plan — Topiszajba MVP

## 1. Overview

The database is a **PostgreSQL** instance managed by **Supabase**. It stores metadata for galleries and images only — binary image files are never stored in the database. Optimized image variants (thumbnail, display) are stored in **Supabase Storage**; high-resolution originals remain on **Google Drive**.

The schema is designed for a **public read-only** frontend (no user authentication in MVP) with a **sync script** as the sole writer, using the `service_role` key which bypasses RLS entirely.

Migration file: `supabase/migrations/20260313000000_initial_schema.sql`

---

## 2. Extensions

| Extension | Purpose |
|---|---|
| `moddatetime` (schema: `extensions`) | Auto-updates `updated_at` columns on row modification via trigger |

---

## 3. Tables

### 3.1 `galleries`

Stores event gallery metadata populated by the sync script from Google Drive folder JSON files.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` | |
| `slug` | `text` | NOT NULL, UNIQUE | URL-friendly identifier, e.g. `summer-open-2025-07-15`. Auto-generated from `event_name` + `event_date` during sync; overridable via gallery JSON |
| `event_name` | `text` | NOT NULL | Display name of the event |
| `event_date` | `date` | NOT NULL | Used for default sort order (newest first) |
| `description` | `text` | nullable | Optional event description |
| `cover_image_id` | `uuid` | nullable, FK → `images.id` (deferred) | Set after images are inserted in the same transaction |
| `image_count` | `integer` | NOT NULL, default `0` | Auto-maintained by trigger on `images` INSERT/DELETE |
| `published` | `boolean` | NOT NULL, default `false` | Controls public visibility; enforced at RLS level |
| `sort_order` | `integer` | nullable | Manual sort override. `NULL` = fall back to `event_date DESC` |
| `google_drive_folder_id` | `text` | NOT NULL, UNIQUE | Stable Drive folder ID used for sync deduplication (never changes even if folder is renamed) |
| `folder` | `text` | NOT NULL | Human-readable Drive folder path (for logging/debugging) |
| `created_at` | `timestamptz` | NOT NULL, default `now()` | |
| `updated_at` | `timestamptz` | NOT NULL, default `now()` | Auto-updated via `moddatetime` trigger |

**Constraints:**
- `UNIQUE (slug)`
- `UNIQUE (google_drive_folder_id)`
- FK `cover_image_id → images.id` — `ON DELETE SET NULL`, `DEFERRABLE INITIALLY DEFERRED`

---

### 3.2 `images`

Stores metadata for each optimized image variant. Binary files live in Supabase Storage.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` | |
| `gallery_id` | `uuid` | NOT NULL, FK → `galleries.id` ON DELETE CASCADE | |
| `original_drive_id` | `text` | NOT NULL, UNIQUE | Stable Drive file ID used for sync deduplication |
| `filename` | `text` | NOT NULL | Original filename from Google Drive |
| `thumbnail_path` | `text` | NOT NULL | Relative Supabase Storage path: `images/{gallery_id}/thumbnails/{filename}.webp` |
| `display_path` | `text` | NOT NULL | Relative Supabase Storage path: `images/{gallery_id}/display/{filename}.webp` |
| `thumbnail_width` | `integer` | NOT NULL | Pixel width of thumbnail variant (max 400px) |
| `thumbnail_height` | `integer` | NOT NULL | Pixel height of thumbnail variant |
| `display_width` | `integer` | NOT NULL | Pixel width of display variant (max 1920px) |
| `display_height` | `integer` | NOT NULL | Pixel height of display variant |
| `thumbnail_size_bytes` | `integer` | nullable | File size of thumbnail in bytes |
| `display_size_bytes` | `integer` | nullable | File size of display image in bytes |
| `sort_order` | `integer` | NOT NULL, default `0`, `CHECK ≥ 0` | Sequential rank derived from Google Drive file modification date |
| `price` | `numeric(10,2)` | nullable | `NULL` = not for sale. Reserved for future purchase feature |
| `currency` | `char(3)` | nullable, default `'PLN'` | ISO 4217 currency code. `NULL` when `price` is `NULL` |
| `watermark_url` | `text` | nullable | Reserved for future watermarking feature |
| `created_at` | `timestamptz` | NOT NULL, default `now()` | |
| `updated_at` | `timestamptz` | NOT NULL, default `now()` | Auto-updated via `moddatetime` trigger |

**Constraints:**
- `UNIQUE (original_drive_id)`
- `UNIQUE (gallery_id, sort_order)` — prevents duplicate positions within a gallery
- `CHECK (sort_order >= 0)`
- FK `gallery_id → galleries.id` — `ON DELETE CASCADE`

---

### 3.3 `sync_logs`

Persists each sync script execution for future admin panel reporting. No public access.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` | |
| `started_at` | `timestamptz` | NOT NULL, default `now()` | |
| `completed_at` | `timestamptz` | nullable | Set when sync finishes (success or failure) |
| `galleries_added` | `integer` | NOT NULL, default `0` | |
| `galleries_updated` | `integer` | NOT NULL, default `0` | |
| `images_added` | `integer` | NOT NULL, default `0` | |
| `images_skipped` | `integer` | NOT NULL, default `0` | Already synced, no action needed |
| `errors` | `jsonb` | NOT NULL, default `[]` | Array of `{ file, gallery_id, error }` objects |
| `status` | `text` | NOT NULL, default `'running'` | `CHECK` constrained to `running`, `completed`, `failed` |
| `created_at` | `timestamptz` | NOT NULL, default `now()` | |

---

## 4. Relationships

```
galleries ──< images
    │               └── (cover_image_id, deferred FK back to images)
    └── sync_logs (independent, no FK)
```

- One gallery has many images (`1:N`)
- `galleries.cover_image_id` references one image from its own gallery (circular, resolved via `DEFERRABLE INITIALLY DEFERRED`)
- Deleting a gallery cascades to delete all its images (`ON DELETE CASCADE`)
- Deleting the cover image sets `cover_image_id` to `NULL` (`ON DELETE SET NULL`)

---

## 5. Triggers

### `handle_updated_at_galleries` / `handle_updated_at_images`
- **When:** `BEFORE UPDATE` on `galleries` / `images`
- **What:** Sets `updated_at = now()` automatically
- **How:** Uses `extensions.moddatetime(updated_at)`

### `maintain_gallery_image_count`
- **When:** `AFTER INSERT OR DELETE` on `images`
- **What:** Increments or decrements `galleries.image_count` for the affected gallery
- **Function:** `update_gallery_image_count()` (plpgsql)
- **Rationale:** Keeps `image_count` always accurate without requiring the sync script or frontend to maintain it manually

---

## 6. Indexes

| Index | Table | Columns | Condition | Purpose |
|---|---|---|---|---|
| `idx_galleries_published_date` | `galleries` | `(event_date DESC)` | `WHERE published = true` | Primary gallery listing sort |
| `idx_galleries_published_sort_order` | `galleries` | `(sort_order NULLS LAST, event_date DESC)` | `WHERE published = true` | Manual sort override fallback |
| `idx_galleries_slug` | `galleries` | `(slug)` | — | Page routing lookup |
| `idx_images_gallery_sort` | `images` | `(gallery_id, sort_order)` | — | Paginated image fetch within a gallery |
| `idx_images_original_drive_id` | `images` | `(original_drive_id)` | — | Sync script deduplication check |

---

## 7. Row-Level Security (RLS)

RLS is enabled on all three tables. The `service_role` key (used by the sync script) bypasses RLS entirely by default in Supabase.

### `galleries`

| Policy | Role | Operation | Condition |
|---|---|---|---|
| `anon can view published galleries` | `anon` | `SELECT` | `published = true` |

### `images`

| Policy | Role | Operation | Condition |
|---|---|---|---|
| `anon can view images of published galleries` | `anon` | `SELECT` | `EXISTS (SELECT 1 FROM galleries WHERE id = gallery_id AND published = true)` |

### `sync_logs`

No public policies — accessible only via `service_role`.

---

## 8. Supabase Storage

Binary image files are stored in a **single public bucket** named `images`.

| Path pattern | Content | Access |
|---|---|---|
| `images/{gallery_id}/thumbnails/{filename}.webp` | Thumbnail variant (max 400px wide) | Public read |
| `images/{gallery_id}/display/{filename}.webp` | Display variant (max 1920px wide) | Public read |

- Full URLs are constructed at query time using Supabase SDK `getPublicUrl(path)` — only relative paths are stored in the `images` table
- Original high-resolution files remain on **Google Drive** and are never uploaded to Supabase Storage in the MVP

---

## 9. Sync Script Behaviour

The sync script uses `service_role` and performs all writes as **upserts** to ensure idempotency:

- `galleries`: `INSERT ... ON CONFLICT (google_drive_folder_id) DO UPDATE`
- `images`: `INSERT ... ON CONFLICT (original_drive_id) DO UPDATE`

**Transaction order per gallery:**
1. `INSERT INTO galleries (..., cover_image_id = NULL)`
2. `INSERT INTO images (gallery_id = ...) ...` (multiple rows)
3. `UPDATE galleries SET cover_image_id = <id of chosen cover image>`

Steps 1–3 run inside a single transaction. The deferred FK on `cover_image_id` is only checked at commit time, allowing the intermediate `NULL` state in step 1.

---

## 10. Future-Proofing (Post-MVP)

The following columns are present in the MVP schema but unused until post-MVP features are built:

| Column | Table | Post-MVP feature |
|---|---|---|
| `price` | `images` | Image purchase system |
| `currency` | `images` | Image purchase system |
| `watermark_url` | `images` | Watermarking for preview images |

Post-MVP entities (`users`, `orders`, `order_items`) will be added as **new tables** with FKs referencing `images.id` and `galleries.id` — no structural changes to the existing MVP tables will be required.
