import type { Tables } from "./db/database.types";

// ─────────────────────────────────────────────────────────────────────────────
// Convenience aliases for raw DB rows
// ─────────────────────────────────────────────────────────────────────────────

type GalleryRow = Tables<"galleries">;
type ImageRow = Tables<"images">;

// ─────────────────────────────────────────────────────────────────────────────
// GalleryDTO
//
// Represents a single published gallery as returned by:
//   GET /api/galleries
//   GET /api/galleries/:slug
//
// Derived from GalleryRow:
//   - Picks only the fields that are safe to expose publicly.
//   - Omits internal fields: `google_drive_folder_id`, `folder`, `published`,
//     and the raw FK `cover_image_id`.
//   - Adds `cover_image_url` — the FK is resolved server-side to a full public
//     Supabase Storage URL (or null when no cover image has been set).
// ─────────────────────────────────────────────────────────────────────────────

export type GalleryDTO = Pick<
  GalleryRow,
  | "id"
  | "slug"
  | "event_name"
  | "event_date"
  | "description"
  | "image_count"
  | "sort_order"
  | "created_at"
  | "updated_at"
> & {
  /** Full public URL resolved from cover_image_id → images.thumbnail_path; null when no cover is set. */
  cover_image_url: string | null;
};

// ─────────────────────────────────────────────────────────────────────────────
// ImageDTO
//
// Represents a single optimised image as returned by:
//   GET /api/galleries/:slug/images
//
// Derived from ImageRow:
//   - Picks only the fields that are safe to expose publicly.
//   - Omits internal/post-MVP fields: `original_drive_id`, `thumbnail_path`,
//     `display_path`, `thumbnail_size_bytes`, `display_size_bytes`, `price`,
//     `currency`, `watermark_url`, `updated_at`.
//   - Adds `thumbnail_url` and `display_url` — the raw storage paths are
//     resolved server-side to full public Supabase Storage URLs.
// ─────────────────────────────────────────────────────────────────────────────

export type ImageDTO = Pick<
  ImageRow,
  | "id"
  | "gallery_id"
  | "filename"
  | "sort_order"
  | "thumbnail_width"
  | "thumbnail_height"
  | "display_width"
  | "display_height"
  | "created_at"
> & {
  /** Full public URL resolved from images.thumbnail_path. Never null. */
  thumbnail_url: string;
  /** Full public URL resolved from images.display_path. Never null. */
  display_url: string;
};

// ─────────────────────────────────────────────────────────────────────────────
// Pagination meta types
// ─────────────────────────────────────────────────────────────────────────────

/** Offset-based pagination metadata used by GET /api/galleries. */
export interface PaginationMeta {
  page: number;
  limit: number;
  /** Total number of published galleries. */
  total: number;
  has_next_page: boolean;
}

/** Cursor-based pagination metadata used by GET /api/galleries/:slug/images. */
export interface CursorPaginationMeta {
  limit: number;
  /**
   * The `sort_order` value to pass as `cursor` on the next request.
   * Equals the sort_order of the first row NOT included in the current page.
   * Null when this is the final page.
   */
  next_cursor: number | null;
  has_next_page: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Paginated response envelopes
// ─────────────────────────────────────────────────────────────────────────────

/** Response shape for GET /api/galleries. */
export interface PaginatedGalleriesResponse {
  data: GalleryDTO[];
  meta: PaginationMeta;
}

/** Response shape for GET /api/galleries/:slug/images. */
export interface PaginatedImagesResponse {
  data: ImageDTO[];
  meta: CursorPaginationMeta;
}

// ─────────────────────────────────────────────────────────────────────────────
// ContactSubmissionDTO
//
// Represents a successfully created contact submission as returned by:
//   POST /api/contact
// ─────────────────────────────────────────────────────────────────────────────

export interface ContactSubmissionDTO {
  id: string;
  created_at: string;
}

/** Response shape for POST /api/contact. */
export interface ContactSubmissionResponse {
  data: ContactSubmissionDTO;
}

// ─────────────────────────────────────────────────────────────────────────────
// RatingDTO
//
// Represents a successfully created rating as returned by:
//   POST /api/rating
// ─────────────────────────────────────────────────────────────────────────────

export interface RatingDTO {
  id: string;
  created_at: string;
}

/** Response shape for POST /api/rating. */
export interface RatingResponse {
  data: RatingDTO;
}

// ─────────────────────────────────────────────────────────────────────────────
// Error types
// ─────────────────────────────────────────────────────────────────────────────

/** Standard machine-readable error codes returned by all API endpoints. */
export type ApiErrorCode = "INVALID_PARAMETER" | "NOT_FOUND" | "INTERNAL_SERVER_ERROR";

export interface ApiError {
  code: ApiErrorCode;
  message: string;
}

/** Standard error envelope returned by all API endpoints on failure. */
export interface ApiErrorResponse {
  error: ApiError;
}

// ─────────────────────────────────────────────────────────────────────────────
// Query parameter types
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validated query parameters for GET /api/galleries.
 * Defaults: page = 1, limit = 20. Constraints: page ≥ 1, limit ∈ [1, 50].
 */
export interface GalleriesQueryParams {
  page: number;
  limit: number;
}

/**
 * Validated query parameters for GET /api/galleries/:slug/images.
 * Defaults: limit = 25, cursor = 0. Constraints: limit ∈ [1, 100], cursor ≥ 0.
 */
export interface GalleryImagesQueryParams {
  limit: number;
  /** Inclusive lower bound on sort_order for cursor-based pagination. */
  cursor: number;
}
