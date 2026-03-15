import { config } from "./config";
import type { SyncErrorEntry, SyncStats } from "./types";
import { DriveAuthError, GalleryMetadataValidationError } from "./types";
import { validateGalleryMetadata } from "./validators/gallery-metadata.validator";
import { GoogleDriveService } from "./services/google-drive.service";
import { ImageProcessingService } from "./services/image-processing.service";
import { StorageService } from "./services/storage.service";
import { GalleryService } from "./services/gallery.service";
import { ImageService } from "./services/image.service";
import { SyncLogService } from "./services/sync-log.service";

/**
 * Coordinates the full sync pipeline:
 *   1. Create sync_log
 *   2. Authenticate with Google Drive
 *   3. Process each sub-folder → gallery
 *   4. Process each image file within a gallery
 *   5. Resolve and set cover image
 *   6. Finalize sync_log
 */
export class SyncOrchestrator {
  private readonly drive = new GoogleDriveService();
  private readonly imageProc = new ImageProcessingService();
  private readonly storage: StorageService;
  private readonly galleries: GalleryService;
  private readonly images: ImageService;
  private readonly syncLogs: SyncLogService;

  constructor() {
    this.storage = new StorageService(config.supabaseUrl, config.supabaseServiceRoleKey);
    this.galleries = new GalleryService(config.supabaseUrl, config.supabaseServiceRoleKey);
    this.images = new ImageService(config.supabaseUrl, config.supabaseServiceRoleKey);
    this.syncLogs = new SyncLogService(config.supabaseUrl, config.supabaseServiceRoleKey);
  }

  async run(): Promise<void> {
    // Step 1 — Create the sync log entry
    const log = await this.syncLogs.createLog();
    const stats: SyncStats = {
      galleries_added: 0,
      galleries_updated: 0,
      images_added: 0,
      images_skipped: 0,
    };

    try {
      // Step 2 — Authenticate with Google Drive (fatal on failure)
      await this.drive.authenticate(config.googleServiceAccountKey);
    } catch (err) {
      const message = err instanceof DriveAuthError ? err.message : `Google Drive auth failed: ${String(err)}`;
      console.error(message);
      await this.syncLogs.fail(log.id, stats);
      throw err;
    }

    // Step 3 — List all gallery sub-folders
    let folders;
    try {
      folders = await this.drive.listFolders(config.googleDriveRootFolderId);
    } catch (err) {
      console.error(`Failed to list Drive folders: ${String(err)}`);
      await this.syncLogs.fail(log.id, stats);
      throw err;
    }

    console.log(`Found ${folders.length} folder(s) to process.`);

    // Step 4 — Process each folder sequentially
    for (const folder of folders) {
      console.log(`\nProcessing folder: ${folder.name} (${folder.id})`);
      await this.processFolder(folder.id, folder.name, log.id, stats);
    }

    // Step 5 — Finalize sync log
    await this.syncLogs.complete(log.id, stats);
    this.printSummary(stats);
  }

  // ---------------------------------------------------------------------------
  // Per-folder processing
  // ---------------------------------------------------------------------------

  private async processFolder(folderId: string, folderName: string, logId: string, stats: SyncStats): Promise<void> {
    // Step 4a — Read and validate gallery.json
    let raw: unknown;
    try {
      raw = await this.drive.readJsonFile(folderId);
    } catch (err) {
      await this.logError(logId, {
        file: `${folderName}/gallery.json`,
        error: `Failed to read gallery.json: ${String(err)}`,
      });
      return;
    }

    let meta;
    try {
      meta = validateGalleryMetadata(raw, folderName);
    } catch (err) {
      const msg = err instanceof GalleryMetadataValidationError ? err.message : String(err);
      await this.logError(logId, { file: `${folderName}/gallery.json`, error: msg });
      return;
    }

    // Step 4b — Upsert gallery row (cover_image_id = NULL initially)
    const slug = this.galleries.generateSlug(meta.eventName, meta.eventDate, meta.id);
    let gallery;
    try {
      const existing = await this.getExistingGallery(folderId);
      gallery = await this.galleries.upsertGallery({
        google_drive_folder_id: folderId,
        folder: folderName,
        slug,
        event_name: meta.eventName,
        event_date: meta.eventDate,
        description: meta.description,
        published: meta.published,
        sort_order: meta.order,
      });
      if (existing) {
        stats.galleries_updated++;
        console.log(`  Updated gallery: ${slug}`);
      } else {
        stats.galleries_added++;
        console.log(`  Created gallery: ${slug}`);
      }
    } catch (err) {
      await this.logError(logId, {
        file: folderName,
        error: `Failed to upsert gallery: ${String(err)}`,
      });
      return;
    }

    // Step 4c — List image files and compute sort orders
    let imageFiles;
    try {
      imageFiles = await this.drive.listImageFiles(folderId);
    } catch (err) {
      await this.logError(logId, {
        file: folderName,
        gallery_id: gallery.id,
        error: `Failed to list image files: ${String(err)}`,
      });
      return;
    }

    const sortOrders = this.imageProc.computeSortOrders(imageFiles);
    console.log(`  ${imageFiles.length} image file(s) found.`);

    // Sort files by their computed sort_order so we upsert in ascending order
    const sortedFiles = [...imageFiles].sort((a, b) => (sortOrders.get(a.id) ?? 0) - (sortOrders.get(b.id) ?? 0));

    // Step 4d — Process each image sequentially
    const processedImageIds: string[] = [];
    let preferredCoverImageId: string | null = null;
    let isFirstImage = true;

    for (const file of sortedFiles) {
      const sortOrder = sortOrders.get(file.id) ?? 0;

      // Step 4d-i — Deduplication check
      const existing = await this.safeCall(() => this.images.findByDriveId(file.id), logId, {
        file: file.name,
        gallery_id: gallery.id,
        context: "deduplication check",
      });

      if (existing === undefined) {
        // safeCall returned undefined due to error — skip image
        continue;
      }

      if (existing) {
        stats.images_skipped++;
        processedImageIds.push(existing.id);
        if (meta.coverImage === file.name) preferredCoverImageId = existing.id;
        console.log(`    Skipped (already exists): ${file.name}`);
        continue;
      }

      // Step 4d-ii — Download
      const buffer = await this.safeCall(() => this.drive.downloadFile(file.id), logId, {
        file: file.name,
        gallery_id: gallery.id,
        context: "download",
      });
      if (buffer === undefined) continue;

      // Step 4d-iii — Process (thumbnail + display)
      const thumbnail = await this.safeCall(() => this.imageProc.generateThumbnail(buffer), logId, {
        file: file.name,
        gallery_id: gallery.id,
        context: "thumbnail generation",
      });
      if (thumbnail === undefined) continue;

      const display = await this.safeCall(() => this.imageProc.generateDisplay(buffer), logId, {
        file: file.name,
        gallery_id: gallery.id,
        context: "display generation",
      });
      if (display === undefined) continue;

      // Step 4d-iv — Upload to Supabase Storage
      const thumbnailPath = this.storage.buildThumbnailPath(gallery.id, file.name);
      const displayPath = this.storage.buildDisplayPath(gallery.id, file.name);

      const thumbUpload = await this.safeCall(
        () => this.storage.upload(thumbnailPath, thumbnail.data, "image/webp"),
        logId,
        { file: file.name, gallery_id: gallery.id, context: "thumbnail upload" }
      );
      if (thumbUpload === undefined) continue;

      const displayUpload = await this.safeCall(
        () => this.storage.upload(displayPath, display.data, "image/webp"),
        logId,
        { file: file.name, gallery_id: gallery.id, context: "display upload" }
      );
      if (displayUpload === undefined) continue;

      // Step 4d-v — Upsert image row
      // Apply sort-order offset pass only on the first image of each gallery
      // to clear out stale positions from a previous sync run.
      const image = await this.safeCall(
        () =>
          this.images.upsertImage(
            {
              gallery_id: gallery.id,
              original_drive_id: file.id,
              filename: file.name,
              thumbnail_path: thumbnailPath,
              display_path: displayPath,
              thumbnail_width: thumbnail.width,
              thumbnail_height: thumbnail.height,
              display_width: display.width,
              display_height: display.height,
              thumbnail_size_bytes: thumbnail.sizeBytes,
              display_size_bytes: display.sizeBytes,
              sort_order: sortOrder,
            },
            isFirstImage
          ),
        logId,
        { file: file.name, gallery_id: gallery.id, context: "DB upsert" }
      );
      if (image === undefined) continue;

      isFirstImage = false;
      stats.images_added++;
      processedImageIds.push(image.id);

      if (meta.coverImage === file.name) preferredCoverImageId = image.id;
      console.log(`    Processed: ${file.name} (sort_order=${sortOrder})`);
    }

    // Step 4e-f — Resolve and set cover image
    const coverImageId = this.resolveCoverImage(preferredCoverImageId, sortedFiles, processedImageIds, sortOrders);

    if (coverImageId) {
      try {
        await this.galleries.setCoverImage(gallery.id, coverImageId);
        console.log(`  Cover image set.`);
      } catch (err) {
        await this.logError(logId, {
          file: folderName,
          gallery_id: gallery.id,
          error: `Failed to set cover image: ${String(err)}`,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Cover image resolution logic (§3 Cover Image Logic)
  // ---------------------------------------------------------------------------

  /**
   * 1. If the coverImage filename matched a successfully processed image → use it.
   * 2. Fall back to the image with sort_order = 0.
   * 3. If no images were processed → return null.
   */
  private resolveCoverImage(
    preferredId: string | null,
    sortedFiles: { id: string; name: string }[],
    processedIds: string[],
    sortOrders: Map<string, number>
  ): string | null {
    if (preferredId && processedIds.includes(preferredId)) {
      return preferredId;
    }

    // Find the Drive file with sort_order = 0
    const firstFile = sortedFiles.find((f) => sortOrders.get(f.id) === 0);
    if (firstFile) {
      // We need to map Drive file ID → image UUID via processedIds.
      // processedIds are in the same iteration order as sortedFiles, so index 0
      // corresponds to sortOrder 0 when all images were processed. However, some
      // may have been skipped. We track by position in sortedFiles vs processedIds.
      // Simpler: the first element of processedIds is whichever image ended up at
      // sort_order=0 (since sortedFiles is already sorted ascending).
      if (processedIds.length > 0) {
        return processedIds[0];
      }
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Wraps any async operation with non-fatal error handling.
   * Returns `undefined` on failure (so callers can `continue` the loop).
   * Returns the result value (including `null`) on success.
   */
  private async safeCall<T>(
    fn: () => Promise<T>,
    logId: string,
    meta: { file: string; gallery_id?: string; context: string }
  ): Promise<T | undefined> {
    try {
      return await fn();
    } catch (err) {
      const error = `${meta.context} failed: ${String(err)}`;
      console.error(`    Error [${meta.file}]: ${error}`);
      await this.logError(logId, { file: meta.file, gallery_id: meta.gallery_id, error });
      return undefined;
    }
  }

  private async logError(logId: string, entry: SyncErrorEntry): Promise<void> {
    await this.syncLogs.addError(logId, entry).catch((e) => {
      console.error(`[SyncLogService] Could not append error entry: ${String(e)}`);
    });
  }

  /**
   * Checks whether a gallery row already exists for a given Drive folder ID.
   * Returns the row or null. Used only to distinguish add vs update in stats.
   */
  private async getExistingGallery(folderId: string): Promise<{ id: string } | null> {
    // We do this indirectly by noting that upsertGallery always returns the
    // final row — instead we track whether it existed before the upsert.
    // This is a lightweight query just for the stats counter.
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });
    const { data } = await db.from("galleries").select("id").eq("google_drive_folder_id", folderId).maybeSingle();
    return data as { id: string } | null;
  }

  private printSummary(stats: SyncStats): void {
    console.log("\n========================================");
    console.log("Sync completed.");
    console.log(`  Galleries added:   ${stats.galleries_added}`);
    console.log(`  Galleries updated: ${stats.galleries_updated}`);
    console.log(`  Images added:      ${stats.images_added}`);
    console.log(`  Images skipped:    ${stats.images_skipped}`);
    console.log("========================================\n");
  }
}
