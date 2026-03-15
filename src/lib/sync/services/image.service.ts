import { createClient } from "@supabase/supabase-js";
import type { Image, UpsertImageDto } from "../types";

const SORT_ORDER_OFFSET = 1_000_000;

/**
 * Handles all `images` table interactions for the sync script.
 * Uses the service-role key to bypass RLS.
 */
export class ImageService {
  private db: ReturnType<typeof createClient>;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });
  }

  /**
   * Returns the existing image row for a given Drive file ID, or null if it
   * does not exist yet. Used for deduplication before any processing begins.
   */
  async findByDriveId(driveId: string): Promise<Image | null> {
    const { data, error } = await this.db.from("images").select().eq("original_drive_id", driveId).maybeSingle();

    if (error) {
      throw new Error(`Failed to query image by drive ID "${driveId}": ${error.message}`);
    }

    return data as Image | null;
  }

  /**
   * Inserts or updates an image row, keyed on `original_drive_id`.
   *
   * Sort-order conflict resolution (UNIQUE gallery_id + sort_order):
   *   1. Temporarily shift all existing rows in this gallery to very high
   *      sort_order values (+ SORT_ORDER_OFFSET).
   *   2. Upsert the new row at its final sort_order.
   *   3. The offset rows are overwritten when their own upsert runs, or they
   *      stay offset-high until the full batch completes (harmless because
   *      images are processed sequentially and each upsert resets the value).
   *
   * This two-pass approach is only applied when `applyOffset` is true (i.e.
   * the first image of a gallery being re-synced).
   */
  async upsertImage(dto: UpsertImageDto, applyOffset = false): Promise<Image> {
    if (applyOffset) {
      await this.offsetExistingRows(dto.gallery_id);
    }

    const { data, error } = await this.db
      .from("images")
      .upsert(
        {
          gallery_id: dto.gallery_id,
          original_drive_id: dto.original_drive_id,
          filename: dto.filename,
          thumbnail_path: dto.thumbnail_path,
          display_path: dto.display_path,
          thumbnail_width: dto.thumbnail_width,
          thumbnail_height: dto.thumbnail_height,
          display_width: dto.display_width,
          display_height: dto.display_height,
          thumbnail_size_bytes: dto.thumbnail_size_bytes,
          display_size_bytes: dto.display_size_bytes,
          sort_order: dto.sort_order,
        },
        { onConflict: "original_drive_id" }
      )
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to upsert image "${dto.filename}": ${error.message}`);
    }

    return data as Image;
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /**
   * Shifts all existing `sort_order` values in a gallery by a large offset so
   * new upserts at their final positions cannot collide with old positions
   * that haven't been overwritten yet.
   */
  private async offsetExistingRows(galleryId: string): Promise<void> {
    // Fetch current sort_order values for the gallery
    const { data, error: fetchError } = await this.db
      .from("images")
      .select("id, sort_order")
      .eq("gallery_id", galleryId)
      .order("sort_order", { ascending: false });

    if (fetchError) {
      throw new Error(`Failed to fetch images for gallery ${galleryId}: ${fetchError.message}`);
    }

    if (!data || data.length === 0) return;

    // Update in descending order to avoid triggering the uniqueness constraint
    // mid-batch (shifting row with order 5 to 1_000_005 before row with order 4).
    for (const row of data) {
      const { error } = await this.db
        .from("images")
        .update({ sort_order: (row as { sort_order: number }).sort_order + SORT_ORDER_OFFSET })
        .eq("id", (row as { id: string }).id);

      if (error) {
        throw new Error(`Failed to offset sort_order for image ${(row as { id: string }).id}: ${error.message}`);
      }
    }
  }
}
