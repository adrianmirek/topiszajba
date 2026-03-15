/**
 * Shared DTOs, result types, and domain models used across all sync service modules.
 */

// ---------------------------------------------------------------------------
// Google Drive primitives
// ---------------------------------------------------------------------------

export interface DriveFolder {
  id: string;
  name: string;
}

export interface DriveFile {
  id: string;
  name: string;
  /** ISO 8601 timestamp — used to derive sort_order */
  modifiedTime: string;
  mimeType: string;
}

// ---------------------------------------------------------------------------
// gallery.json metadata (raw, before Zod validation)
// ---------------------------------------------------------------------------

export interface GalleryMetadata {
  /** Optional slug override; must match ^[a-z0-9-]+$ */
  id?: string;
  eventName: string;
  /** YYYY-MM-DD */
  eventDate: string;
  description?: string;
  /** Filename of the preferred cover image */
  coverImage?: string;
  published: boolean;
  order?: number;
}

// ---------------------------------------------------------------------------
// Image processing results
// ---------------------------------------------------------------------------

export interface ProcessedImageVariant {
  data: Buffer;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface ProcessedImage {
  thumbnail: ProcessedImageVariant;
  display: ProcessedImageVariant;
}

// ---------------------------------------------------------------------------
// Database DTOs
// ---------------------------------------------------------------------------

export interface UpsertGalleryDto {
  google_drive_folder_id: string;
  /** Human-readable Drive path for logging */
  folder: string;
  slug: string;
  event_name: string;
  event_date: string;
  description?: string;
  published: boolean;
  sort_order?: number;
}

export interface UpsertImageDto {
  gallery_id: string;
  original_drive_id: string;
  filename: string;
  thumbnail_path: string;
  display_path: string;
  thumbnail_width: number;
  thumbnail_height: number;
  display_width: number;
  display_height: number;
  thumbnail_size_bytes: number;
  display_size_bytes: number;
  sort_order: number;
}

// ---------------------------------------------------------------------------
// Database row shapes returned from Supabase
// ---------------------------------------------------------------------------

export interface Gallery {
  id: string;
  slug: string;
  event_name: string;
  event_date: string;
  description: string | null;
  cover_image_id: string | null;
  image_count: number;
  published: boolean;
  sort_order: number | null;
  google_drive_folder_id: string;
  folder: string;
  created_at: string;
  updated_at: string;
}

export interface Image {
  id: string;
  gallery_id: string;
  original_drive_id: string;
  filename: string;
  thumbnail_path: string;
  display_path: string;
  thumbnail_width: number;
  thumbnail_height: number;
  display_width: number;
  display_height: number;
  thumbnail_size_bytes: number | null;
  display_size_bytes: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SyncLog {
  id: string;
  started_at: string;
  completed_at: string | null;
  galleries_added: number;
  galleries_updated: number;
  images_added: number;
  images_skipped: number;
  errors: SyncErrorEntry[];
  status: "running" | "completed" | "failed";
  created_at: string;
}

// ---------------------------------------------------------------------------
// Sync log helpers
// ---------------------------------------------------------------------------

export interface SyncErrorEntry {
  /** Drive filename or folder name that caused the error */
  file: string;
  /** UUID of the gallery, if the error is image-scoped */
  gallery_id?: string;
  /** Human-readable error description */
  error: string;
}

export interface SyncStats {
  galleries_added: number;
  galleries_updated: number;
  images_added: number;
  images_skipped: number;
}

// ---------------------------------------------------------------------------
// Custom error types
// ---------------------------------------------------------------------------

export class GalleryMetadataValidationError extends Error {
  constructor(
    public readonly folderName: string,
    public readonly details: string
  ) {
    super(`gallery.json validation failed for "${folderName}": ${details}`);
    this.name = "GalleryMetadataValidationError";
  }
}

export class DriveAuthError extends Error {
  constructor(cause: unknown) {
    super(`Google Drive authentication failed: ${String(cause)}`);
    this.name = "DriveAuthError";
  }
}
