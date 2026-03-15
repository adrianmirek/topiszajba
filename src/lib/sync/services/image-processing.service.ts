import sharp from "sharp";
import type { DriveFile, ProcessedImageVariant } from "../types";

const THUMBNAIL_MAX_WIDTH = 400;
const THUMBNAIL_QUALITY = 80;

const DISPLAY_MAX_WIDTH = 1920;
const DISPLAY_QUALITY = 85;

/**
 * Sharp-based image optimization service.
 * All methods are stateless and can be called without instantiation state.
 */
export class ImageProcessingService {
  /**
   * Generates a thumbnail variant: max 400 px wide, aspect-ratio preserved,
   * WebP quality 80.
   */
  async generateThumbnail(buffer: Buffer): Promise<ProcessedImageVariant> {
    return this.processVariant(buffer, THUMBNAIL_MAX_WIDTH, THUMBNAIL_QUALITY);
  }

  /**
   * Generates a display variant: max 1920 px wide, aspect-ratio preserved,
   * WebP quality 85.
   */
  async generateDisplay(buffer: Buffer): Promise<ProcessedImageVariant> {
    return this.processVariant(buffer, DISPLAY_MAX_WIDTH, DISPLAY_QUALITY);
  }

  /**
   * Assigns a sequential sort_order (0-based) to each file based on its
   * modifiedTime ascending. Returns a map of Drive file ID → sort_order.
   */
  computeSortOrders(files: DriveFile[]): Map<string, number> {
    const sorted = [...files].sort((a, b) => new Date(a.modifiedTime).getTime() - new Date(b.modifiedTime).getTime());

    const result = new Map<string, number>();
    sorted.forEach((file, index) => {
      result.set(file.id, index);
    });

    return result;
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private async processVariant(buffer: Buffer, maxWidth: number, quality: number): Promise<ProcessedImageVariant> {
    const pipeline = sharp(buffer).resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality });

    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

    return {
      data,
      width: info.width,
      height: info.height,
      sizeBytes: info.size,
    };
  }
}
