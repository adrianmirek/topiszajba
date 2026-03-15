import { createClient } from "@supabase/supabase-js";

const BUCKET = "images";

/**
 * Wraps Supabase Storage uploads for the sync script.
 * Requires the service-role key so that RLS does not block writes.
 */
export class StorageService {
  private storage: ReturnType<typeof createClient>["storage"];

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    const client = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });
    this.storage = client.storage;
  }

  /**
   * Uploads a buffer to Supabase Storage.
   * Uses `upsert: true` so re-syncing cleanly overwrites existing variants.
   */
  async upload(path: string, buffer: Buffer, contentType: string): Promise<true> {
    const { error } = await this.storage.from(BUCKET).upload(path, buffer, {
      contentType,
      upsert: true,
    });

    if (error) {
      throw new Error(`Storage upload failed for "${path}": ${error.message}`);
    }

    return true;
  }

  /**
   * `images/{galleryId}/thumbnails/{filename}.webp`
   */
  buildThumbnailPath(galleryId: string, filename: string): string {
    const base = stripExtension(filename);
    return `images/${galleryId}/thumbnails/${base}.webp`;
  }

  /**
   * `images/{galleryId}/display/{filename}.webp`
   */
  buildDisplayPath(galleryId: string, filename: string): string {
    const base = stripExtension(filename);
    return `images/${galleryId}/display/${base}.webp`;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Removes the file extension from a filename, e.g. "photo.JPG" → "photo" */
function stripExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  return lastDot > 0 ? filename.slice(0, lastDot) : filename;
}
