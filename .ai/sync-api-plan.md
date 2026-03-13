# Sync Service Plan

## Architecture Overview

The sync process is a **CLI script** (`src/lib/sync/index.ts`) executed manually via `tsx`. It authenticates to Google Drive and Supabase using a service-role key that bypasses RLS entirely. All logic is decomposed into focused service modules coordinated by a single orchestrator.

```mermaid
flowchart TD
    CLI[CLI Entry Point] --> Orchestrator
    Orchestrator --> SyncLogService
    Orchestrator --> DriveService
    Orchestrator --> MetaValidator
    Orchestrator --> GalleryService
    Orchestrator --> ImageService
    Orchestrator --> ImageProcessingService
    Orchestrator --> StorageService

    DriveService -->|"OAuth2 / Service Account"| GoogleDriveAPI["Google Drive API v3"]
    ImageProcessingService -->|"sharp"| ProcessedImages["WebP variants"]
    StorageService --> SupabaseStorage["Supabase Storage (images bucket)"]
    GalleryService --> SupabaseDB["Supabase DB — galleries"]
    ImageService --> SupabaseDB2["Supabase DB — images"]
    SyncLogService --> SupabaseDB3["Supabase DB — sync_logs"]
```

### File Structure

```
src/lib/sync/
├── index.ts                           # CLI entry point
├── orchestrator.ts                    # SyncOrchestrator class
├── config.ts                          # Env-var configuration
├── types.ts                           # Shared DTOs and result types
├── services/
│   ├── google-drive.service.ts        # Drive API wrapper
│   ├── image-processing.service.ts    # sharp-based optimization
│   ├── storage.service.ts             # Supabase Storage uploads
│   ├── gallery.service.ts             # galleries table CRUD
│   ├── image.service.ts               # images table CRUD
│   └── sync-log.service.ts            # sync_logs lifecycle
└── validators/
    └── gallery-metadata.validator.ts  # Zod schema for gallery.json
```

Key dependencies to install: `google-auth-library`, `googleapis`, `sharp`, `zod`.

---

## 1. Resources

### `galleries` — DB table
- Represents a Google Drive sub-folder.
- Deduplicated by `google_drive_folder_id` (upsert on conflict).
- `slug` auto-generated as `kebab-case(event_name)-event_date`; overridable via `id` field in `gallery.json`.
- `cover_image_id` uses a deferred FK — written as `NULL` on initial insert and updated after images are upserted.
- `image_count` is auto-maintained by the DB trigger `maintain_gallery_image_count` — the sync service never writes this column directly.

### `images` — DB table
- Represents a single Google Drive image file.
- Deduplicated by `original_drive_id` (upsert on conflict).
- `sort_order` derived from Drive file `modifiedTime` ascending (sequential rank starting at 0 within the gallery).
- Only relative storage paths are stored (`thumbnail_path`, `display_path`); full public URLs are resolved at query time via `getPublicUrl()`.

### `sync_logs` — DB table
- One row per script execution.
- Created at script start with `status = 'running'`.
- Finalized on exit with `status = 'completed'` or `'failed'`.
- `errors` jsonb array accumulates non-fatal per-image and per-gallery error objects: `{ file, gallery_id, error }`.

### Supabase Storage — `images` bucket
- Thumbnail path: `images/{gallery_id}/thumbnails/{filename}.webp`
- Display path: `images/{gallery_id}/display/{filename}.webp`
- Bucket is public; no auth required to read.
- Uploads use `upsert: true` to overwrite existing variants on re-sync.

### Google Drive — source, read-only
- Root folder configured via `GOOGLE_DRIVE_ROOT_FOLDER_ID`.
- Each direct sub-folder maps to one gallery.
- Each sub-folder must contain a `gallery.json` metadata file.
- Image files: any raster format supported by `sharp` (JPEG, PNG, HEIC, etc.).

---

## 2. Services

### `GoogleDriveService`
| Method | Signature | Description |
|---|---|---|
| `authenticate` | `() → void` | Initializes Drive client from service account key |
| `listFolders` | `(rootFolderId: string) → DriveFolder[]` | Lists direct sub-folders of root |
| `listImageFiles` | `(folderId: string) → DriveFile[]` | Lists image files in folder, excludes `gallery.json` |
| `readJsonFile` | `(folderId: string) → unknown` | Reads and parses `gallery.json` from folder |
| `downloadFile` | `(fileId: string) → Buffer` | Downloads binary content of a Drive file |

Retry strategy: exponential backoff on HTTP 429 and 5xx, max 3 retries, base delay 1 s.

---

### `GalleryMetadataValidator`
Validates the parsed `gallery.json` using **Zod**:

```typescript
const GalleryMetadataSchema = z.object({
  id:          z.string().regex(/^[a-z0-9-]+$/).optional(), // slug override
  eventName:   z.string().min(1),
  eventDate:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().optional(),
  coverImage:  z.string().optional(),                       // filename of preferred cover
  published:   z.boolean(),
  order:       z.number().int().min(0).optional(),
});
```

Validation failure throws `GalleryMetadataValidationError` → gallery is skipped and error appended to `sync_logs.errors`.

---

### `ImageProcessingService`
Uses the **sharp** library.

| Method | Output | Spec |
|---|---|---|
| `generateThumbnail(buffer)` | `{ data, width, height, sizeBytes }` | Max 400 px wide, aspect-ratio preserved, WebP quality 80 |
| `generateDisplay(buffer)` | `{ data, width, height, sizeBytes }` | Max 1920 px wide, aspect-ratio preserved, WebP quality 85 |
| `computeSortOrders(files)` | `Map<fileId, sortOrder>` | Sort by `modifiedTime` ascending; assign sequential rank from 0 |

---

### `StorageService`
| Method | Description |
|---|---|
| `upload(path, buffer, contentType)` | Uploads buffer to Supabase Storage with `upsert: true` |
| `buildThumbnailPath(galleryId, filename)` | Returns `images/{galleryId}/thumbnails/{filename}.webp` |
| `buildDisplayPath(galleryId, filename)` | Returns `images/{galleryId}/display/{filename}.webp` |

---

### `GalleryService`
| Method | Description |
|---|---|
| `upsertGallery(dto: UpsertGalleryDto)` | `INSERT ... ON CONFLICT (google_drive_folder_id) DO UPDATE` all mutable columns; returns upserted row |
| `setCoverImage(galleryId, imageId)` | `UPDATE galleries SET cover_image_id = imageId WHERE id = galleryId` |
| `generateSlug(eventName, eventDate, override?)` | Produces `kebab-case(eventName)-eventDate`; uses `override` when provided |

`UpsertGalleryDto` fields: `google_drive_folder_id`, `folder`, `slug`, `event_name`, `event_date`, `description`, `published`, `sort_order`.

---

### `ImageService`
| Method | Description |
|---|---|
| `findByDriveId(driveId)` | Returns `Image \| null` — deduplication check |
| `upsertImage(dto: UpsertImageDto)` | `INSERT ... ON CONFLICT (original_drive_id) DO UPDATE` all mutable columns |

`UpsertImageDto` fields: `gallery_id`, `original_drive_id`, `filename`, `thumbnail_path`, `display_path`, `thumbnail_width`, `thumbnail_height`, `display_width`, `display_height`, `thumbnail_size_bytes`, `display_size_bytes`, `sort_order`.

---

### `SyncLogService`
| Method | Description |
|---|---|
| `createLog()` | Inserts row with `status = 'running'`; returns `SyncLog` |
| `addError(logId, entry)` | Appends `{ file, gallery_id, error }` to `errors` jsonb array |
| `complete(logId, stats)` | Sets `status = 'completed'`, `completed_at = now()`, and all counters |
| `fail(logId, stats)` | Sets `status = 'failed'`, `completed_at = now()`, and all counters |

`SyncStats`: `{ galleries_added, galleries_updated, images_added, images_skipped }`.

---

### `SyncOrchestrator`
Main execution flow:

```
1.  Create sync_log                  (status = 'running')
2.  Authenticate with Google Drive
3.  List sub-folders under GOOGLE_DRIVE_ROOT_FOLDER_ID
4.  For each folder:
    a. Read + validate gallery.json  → on error: log, skip folder, continue
    b. Upsert gallery row            (cover_image_id = NULL)
    c. List image files; compute sort_order map from modifiedTime
    d. For each image file (sequential):
       i.   findByDriveId            → if found: increment skipped, continue
       ii.  downloadFile             → on error: log, skip image, continue
       iii. generateThumbnail + generateDisplay
                                     → on error: log, skip image, continue
       iv.  upload thumbnail + display to Storage
                                     → on error: log, skip image, continue
       v.   upsertImage              → on error: log, skip image, continue
    e. Resolve cover image (see §3 Cover Image Logic)
    f. setCoverImage on gallery
5.  Finalize sync_log               (completed / failed + counters)
6.  Print summary to stdout
```

---

## 3. Validation and Business Logic

### Gallery JSON Validation
- `eventName`: required, non-empty string.
- `eventDate`: required, must match `YYYY-MM-DD`; validated as a real calendar date.
- `published`: required explicit boolean — no defaulting allowed.
- `id` (slug override): if provided, must match `^[a-z0-9-]+$`.
- `order`: if provided, must be a non-negative integer.
- Failure: entire gallery skipped, error appended to `sync_logs.errors`.

### Slug Generation and Uniqueness
- Default slug: `slugify(eventName) + '-' + eventDate` (e.g. `summer-open-2025-07-15`).
- Override: use `id` from `gallery.json` when present.
- Slug is re-generated on every upsert to pick up metadata changes.
- The DB `UNIQUE (slug)` constraint is the final guard; a conflict aborts that gallery's upsert and is logged as a fatal gallery error.

### Sort Order Conflict Resolution (`UNIQUE (gallery_id, sort_order)`)
- Images are upserted in ascending `sort_order` order within each gallery.
- Before inserting new images into an existing gallery, a two-pass approach is used:
  1. Temporarily offset existing rows' `sort_order` to high values.
  2. Upsert all rows at their final positions.
- This prevents a mid-batch uniqueness conflict when sort positions shift.

### Image Deduplication
- `findByDriveId(original_drive_id)` is called before any processing.
- Found → increment `images_skipped`, skip all download/process/upload steps.
- Not found → full pipeline.

### Cover Image Selection Logic
1. If `coverImage` in `gallery.json` matches the filename of a successfully upserted image → use that image's `id`.
2. If not specified, not matched, or the named file failed processing → fall back to the image with `sort_order = 0`.
3. If the gallery has no successfully processed images → `cover_image_id` remains `NULL`.

### Deferred FK and Transaction Integrity
- The FK `galleries.cover_image_id → images.id` is `DEFERRABLE INITIALLY DEFERRED`, enforced only at commit time.
- The 3-step pattern (upsert gallery with `NULL`, upsert images, update cover) is safe within a single connection without an explicit transaction block in the JS client.
- If `setCoverImage` fails, the gallery remains functional with `cover_image_id = NULL` — a non-fatal logged error.

### Error Isolation Strategy
| Scope | Behaviour |
|---|---|
| Google Drive auth failure | Fatal — abort sync, set log to `failed` |
| Supabase connection failure | Fatal — abort sync, set log to `failed` |
| `gallery.json` parse / validation error | Non-fatal — skip gallery, log error, continue |
| Image download failure | Non-fatal — skip image, log error, continue |
| Image processing failure | Non-fatal — skip image, log error, continue |
| Storage upload failure | Non-fatal — skip image, log error, continue |
| DB upsert failure (image) | Non-fatal — skip image, log error, continue |
| Slug uniqueness conflict | Non-fatal — skip gallery, log error, continue |

### Idempotency
- All DB writes use upsert patterns (`ON CONFLICT ... DO UPDATE`).
- Storage uploads use `upsert: true` — re-syncing overwrites existing optimized files cleanly.
- Re-running on unchanged Drive content results in all images being skipped (`images_skipped = N`) and zero side effects.

### Rate Limiting
- Google Drive API: exponential backoff on 429 / 5xx, max 3 retries, base delay 1 s.
- Images are processed **sequentially** within each gallery to keep peak memory usage to a single `sharp` buffer.
- Galleries are processed **sequentially** — no concurrency in MVP.

### Configuration (environment variables)
| Variable | Purpose |
|---|---|
| `GOOGLE_DRIVE_ROOT_FOLDER_ID` | Drive folder ID containing all gallery sub-folders |
| `GOOGLE_SERVICE_ACCOUNT_KEY` | Service account JSON key (base64-encoded or file path) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key — bypasses all RLS policies |
