import { createClient } from "@supabase/supabase-js";
import type { Gallery, UpsertGalleryDto } from "../types";

/**
 * Handles all `galleries` table interactions for the sync script.
 * Uses the service-role key to bypass RLS.
 */
export class GalleryService {
  private db: ReturnType<typeof createClient>;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });
  }

  /**
   * Inserts or updates a gallery row, keyed on `google_drive_folder_id`.
   * Returns the full upserted row.
   * Throws on DB error (e.g. slug uniqueness conflict).
   */
  async upsertGallery(dto: UpsertGalleryDto): Promise<Gallery> {
    const { data, error } = await this.db
      .from("galleries")
      .upsert(
        {
          google_drive_folder_id: dto.google_drive_folder_id,
          folder: dto.folder,
          slug: dto.slug,
          event_name: dto.event_name,
          event_date: dto.event_date,
          description: dto.description ?? null,
          published: dto.published,
          sort_order: dto.sort_order ?? null,
          // cover_image_id is intentionally omitted here (deferred FK pattern)
        },
        { onConflict: "google_drive_folder_id" }
      )
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to upsert gallery "${dto.slug}": ${error.message}`);
    }

    return data as Gallery;
  }

  /**
   * Updates `cover_image_id` on a gallery after all its images are processed.
   * A failure here is non-fatal — the gallery remains functional with NULL cover.
   */
  async setCoverImage(galleryId: string, imageId: string): Promise<void> {
    const { error } = await this.db.from("galleries").update({ cover_image_id: imageId }).eq("id", galleryId);

    if (error) {
      throw new Error(`Failed to set cover image for gallery ${galleryId}: ${error.message}`);
    }
  }

  /**
   * Generates a URL-safe slug from event name and date.
   * Uses `override` when provided (validated upstream to match ^[a-z0-9-]+$).
   *
   * Example: ("Summer Open", "2025-07-15") → "summer-open-2025-07-15"
   */
  generateSlug(eventName: string, eventDate: string, override?: string): string {
    if (override) return override;
    const slugifiedName = eventName
      .toLowerCase()
      .normalize("NFD")
      // Remove diacritics (e.g. ą → a)
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return `${slugifiedName}-${eventDate}`;
  }
}
