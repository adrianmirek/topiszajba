# REST API Plan

## 1. Resources

### 1.1 Galleries
Corresponds to the `galleries` database table. Represents a darts event photo gallery populated by the sync script from Google Drive folders. Only galleries with `published = true` are accessible via the public API — enforced by Supabase Row-Level Security.

**Fields exposed in API responses:**

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `slug` | text | URL-friendly identifier, e.g. `summer-open-2025-07-15` |
| `event_name` | text | Display name of the event |
| `event_date` | string (ISO date) | `YYYY-MM-DD` |
| `description` | string \| null | Optional event description |
| `cover_image_url` | string \| null | Full public URL resolved from `cover_image_id → images.thumbnail_path`; `null` when no cover is set |
| `image_count` | integer | Auto-maintained by DB trigger |
| `sort_order` | integer \| null | Manual sort override; `null` falls back to `event_date DESC` |
| `created_at` | string (ISO 8601) | |
| `updated_at` | string (ISO 8601) | |

**Fields NOT exposed:** `google_drive_folder_id`, `folder`, `cover_image_id` (resolved to URL instead).

---

### 1.2 Images
Corresponds to the `images` database table. Represents a single optimized image within a gallery. Only images belonging to published galleries are accessible — enforced by Supabase RLS via subquery on `galleries.published`.

**Fields exposed in API responses:**

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `gallery_id` | uuid | Parent gallery reference |
| `filename` | text | Original filename from Google Drive |
| `sort_order` | integer | Position within gallery (≥ 0, unique per gallery) |
| `thumbnail_url` | string | Full public URL resolved from `thumbnail_path` |
| `thumbnail_width` | integer | Pixel width (max 400 px) |
| `thumbnail_height` | integer | Pixel height |
| `display_url` | string | Full public URL resolved from `display_path` |
| `display_width` | integer | Pixel width (max 1920 px) |
| `display_height` | integer | Pixel height |
| `created_at` | string (ISO 8601) | |

**Fields NOT exposed in MVP:** `price`, `currency`, `watermark_url` (post-MVP), `original_drive_id`, `thumbnail_path`, `display_path` (internal), `thumbnail_size_bytes`, `display_size_bytes`.

---

### 1.3 Sync Logs
Corresponds to the `sync_logs` table. **Not exposed via any public REST endpoint.** Accessible only by the sync CLI script via the Supabase `service_role` key, which bypasses RLS entirely.

---

## 2. Endpoints

### 2.1 Galleries

---

#### `GET /api/galleries`

Returns a paginated list of published galleries.

**Query Parameters:**

| Parameter | Type | Default | Constraints | Description |
|---|---|---|---|---|
| `page` | integer | `1` | ≥ 1 | Page number (1-indexed) |
| `limit` | integer | `20` | 1–50 | Results per page |

**Sorting:** `sort_order NULLS LAST, event_date DESC` — matches the `idx_galleries_published_sort_order` partial index on `published = true`.

**Response `200 OK`:**
```json
{
  "data": [
    {
      "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "slug": "summer-open-2025-07-15",
      "event_name": "Summer Open 2025",
      "event_date": "2025-07-15",
      "description": "Annual summer darts open tournament.",
      "cover_image_url": "https://<project>.supabase.co/storage/v1/object/public/images/3fa8.../thumbnails/img001.webp",
      "image_count": 42,
      "sort_order": null,
      "created_at": "2025-07-16T10:00:00Z",
      "updated_at": "2025-07-16T10:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 5,
    "has_next_page": false
  }
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400 Bad Request` | `page` or `limit` is not a valid integer, or `limit` exceeds 50 |
| `500 Internal Server Error` | Database or upstream error |

---

#### `GET /api/galleries/:slug`

Returns a single published gallery identified by its slug.

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `slug` | string | URL-friendly gallery identifier matching `^[a-z0-9-]+$` |

**Response `200 OK`:**
```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "slug": "summer-open-2025-07-15",
  "event_name": "Summer Open 2025",
  "event_date": "2025-07-15",
  "description": "Annual summer darts open tournament.",
  "cover_image_url": "https://<project>.supabase.co/storage/v1/object/public/images/3fa8.../thumbnails/img001.webp",
  "image_count": 42,
  "sort_order": null,
  "created_at": "2025-07-16T10:00:00Z",
  "updated_at": "2025-07-16T10:00:00Z"
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `404 Not Found` | Gallery does not exist **or** `published = false` |
| `500 Internal Server Error` | Database or upstream error |

> **Security note:** Unpublished galleries return `404`, not `403`, to prevent enumeration of their existence by anonymous users.

---

### 2.2 Images

---

#### `GET /api/galleries/:slug/images`

Returns a cursor-paginated list of images for a published gallery, ordered by `sort_order ASC`. Designed for infinite scroll: cursor-based pagination is position-stable and avoids duplicates or gaps when the client fetches successive pages.

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `slug` | string | URL-friendly gallery identifier |

**Query Parameters:**

| Parameter | Type | Default | Constraints | Description |
|---|---|---|---|---|
| `limit` | integer | `25` | 1–100 | Images per page |
| `cursor` | integer | `0` | ≥ 0 | Inclusive lower bound on `sort_order`. Omit or pass `0` for the first page. Pass `next_cursor` from the previous response for subsequent pages. |

**Pagination query logic:**
```sql
SELECT * FROM images
WHERE gallery_id = <resolved_gallery_id>
  AND sort_order >= <cursor>
ORDER BY sort_order ASC
LIMIT <limit> + 1
```
If `limit + 1` rows are returned: strip the extra row, set `has_next_page = true`, `next_cursor = stripped_row.sort_order`. Otherwise `has_next_page = false`, `next_cursor = null`.

**Matches index:** `idx_images_gallery_sort` on `(gallery_id, sort_order)`.

**Response `200 OK`:**
```json
{
  "data": [
    {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "gallery_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "filename": "img001.jpg",
      "sort_order": 0,
      "thumbnail_url": "https://<project>.supabase.co/storage/v1/object/public/images/3fa8.../thumbnails/img001.webp",
      "thumbnail_width": 400,
      "thumbnail_height": 267,
      "display_url": "https://<project>.supabase.co/storage/v1/object/public/images/3fa8.../display/img001.webp",
      "display_width": 1920,
      "display_height": 1280,
      "created_at": "2025-07-16T10:00:00Z"
    }
  ],
  "meta": {
    "limit": 25,
    "next_cursor": 25,
    "has_next_page": true
  }
}
```

When all images have been fetched:
```json
{
  "data": [...],
  "meta": {
    "limit": 25,
    "next_cursor": null,
    "has_next_page": false
  }
}
```

**Error Responses:**

| Code | Condition |
|---|---|
| `400 Bad Request` | `limit` or `cursor` is not a valid non-negative integer, or `limit` exceeds 100 |
| `404 Not Found` | Gallery does not exist or `published = false` |
| `500 Internal Server Error` | Database or upstream error |

---

## 3. Validation and Business Logic

### 3.1 Gallery Validation Rules

| Rule | DB Source | Enforcement Point |
|---|---|---|
| Only `published = true` galleries are visible | RLS policy `anon can view published galleries` | Supabase anon client enforces automatically on every query |
| `slug` is lowercase alphanumeric + hyphens, unique | `UNIQUE (slug)`, sync Zod validator `^[a-z0-9-]+$` | Guaranteed by sync script; API uses slug as read-only lookup key |
| `event_name` is a non-empty string | `NOT NULL`, Zod `z.string().min(1)` | Guaranteed by sync script |
| `event_date` is a valid calendar date | PostgreSQL `date` type + Zod `^\d{4}-\d{2}-\d{2}$` | Guaranteed by sync script; returned as ISO date string |
| `image_count` is a non-negative integer, always accurate | DB trigger `maintain_gallery_image_count` | Not writable via API |
| `cover_image_url` may be `null` | Nullable FK `cover_image_id → images.id` | Returned as `null` when `cover_image_id IS NULL` |
| Unpublished galleries return `404` (not `403`) | Business rule | Prevents existence enumeration by anonymous users |

---

### 3.2 Image Validation Rules

| Rule | DB Source | Enforcement Point |
|---|---|---|
| Only images of published galleries are visible | RLS policy: `EXISTS (SELECT 1 FROM galleries WHERE id = gallery_id AND published = true)` | Supabase anon client enforces automatically |
| `sort_order` ≥ 0 | `CHECK (sort_order >= 0)` | Guaranteed by sync script |
| `sort_order` is unique within a gallery | `UNIQUE (gallery_id, sort_order)` | Guaranteed by sync script two-pass upsert |
| `thumbnail_url` and `display_url` are always non-null | `NOT NULL` on `thumbnail_path` / `display_path` | Guaranteed by `ImageProcessingService`; resolved to full URLs at query time |
| All dimension fields are positive integers | `NOT NULL` on dimension columns | Guaranteed by `ImageProcessingService` via `sharp` |

---

### 3.3 Query Parameter Validation

All endpoints validate query parameters and return `400 Bad Request` for invalid inputs.

| Endpoint | Parameter | Rule |
|---|---|---|
| `GET /api/galleries` | `page` | Positive integer; default `1` |
| `GET /api/galleries` | `limit` | Positive integer, 1–50; default `20` |
| `GET /api/galleries/:slug/images` | `limit` | Positive integer, 1–100; default `25` |
| `GET /api/galleries/:slug/images` | `cursor` | Non-negative integer; default `0` |
| `GET /api/galleries/:slug` | `slug` (path) | Must match `^[a-z0-9-]+$`; `404` if no matching published gallery |

**Error response format (all endpoints):**
```json
{
  "error": {
    "code": "INVALID_PARAMETER",
    "message": "Query parameter 'limit' must be a positive integer no greater than 50."
  }
}
```

Standard error codes: `INVALID_PARAMETER`, `NOT_FOUND`, `INTERNAL_SERVER_ERROR`.

---

### 3.4 Business Logic

#### Gallery Sort Order
Galleries are sorted by `sort_order NULLS LAST, event_date DESC`:
- Galleries with an explicit integer `sort_order` are ranked first in ascending order.
- Galleries where `sort_order IS NULL` fall back to `event_date DESC` (newest first), matching the FR-003 requirement.
- This dual-sort is serviced by `idx_galleries_published_sort_order`.

#### Image Sort Order Within a Gallery
Images are ordered by `sort_order ASC`, which reflects the photographer-curated sequence derived from Google Drive file modification timestamps. This ordering matches `idx_images_gallery_sort` and is stable across paginated requests.

#### Image URL Resolution
The database stores **relative storage paths** (e.g. `images/{gallery_id}/thumbnails/{filename}.webp`). The API resolves these to full public HTTPS URLs using the Supabase Storage SDK `getPublicUrl(path)` before serializing responses. The pattern is:
```
https://<SUPABASE_PROJECT_URL>/storage/v1/object/public/images/{gallery_id}/thumbnails/{filename}.webp
```
Raw paths are never exposed in API responses.

#### Cover Image Resolution
`galleries.cover_image_id` is a nullable FK to `images.id`. To build `cover_image_url`, the API performs a JOIN (or nested select) to retrieve the corresponding `thumbnail_path` and resolves it to a public URL. When `cover_image_id IS NULL` (no images were successfully processed), `cover_image_url` is returned as `null`.

#### Cursor-Based Pagination for Images (Infinite Scroll)
The images endpoint uses cursor-based pagination anchored on `sort_order`:
- **First page:** omit `cursor` (defaults to `0`); returns images with `sort_order >= 0`.
- **Subsequent pages:** pass `next_cursor` from the previous response as `cursor`.
- `next_cursor` equals the `sort_order` of the first image that was NOT included in the current page (i.e., the `(limit+1)`-th row's `sort_order`). Passing it as `cursor` on the next request produces a seamless continuation.
- Because `sort_order` is unique per gallery and the index `idx_images_gallery_sort` covers `(gallery_id, sort_order)`, each page fetch is an efficient index range scan.

#### No Write Endpoints
The REST API is **entirely read-only** in MVP. All writes are performed by the sync CLI script (`src/lib/sync/index.ts`) using the Supabase `service_role` key. No `POST`, `PUT`, `PATCH`, or `DELETE` endpoints are defined.

---

### 3.5 Security and Performance

#### Authentication
No user authentication is required in MVP. All public endpoints use the Supabase **anon** key. Supabase RLS policies enforce data visibility at the database level, independently of application logic.

#### Rate Limiting
Rate limiting is applied in Astro middleware (`src/middleware/index.ts`) or delegated to the upstream DigitalOcean reverse proxy:
- **Limit:** 60 requests per minute per IP address for all `/api/*` routes.
- **Response on breach:** `429 Too Many Requests` with a `Retry-After` header.

#### Caching
All GET endpoints return the following cache headers to leverage CDN and browser caching (safe since data changes only when the sync script runs):
```
Cache-Control: public, max-age=60, stale-while-revalidate=300
```

#### CORS
API routes accept requests only from the application's own origin (same-origin in production). No cross-origin API access is required in MVP.

#### Information Leakage Prevention
- Unpublished galleries respond with `404` rather than `403` or any gallery data, preventing clients from distinguishing between non-existent and unpublished galleries.
- Internal fields (`google_drive_folder_id`, `folder`, raw storage paths, sync-related fields) are never included in API responses.
- Stack traces and raw database errors are never forwarded to clients; generic `500 Internal Server Error` responses are returned instead, with details logged server-side only.
