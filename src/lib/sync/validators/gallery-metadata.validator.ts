import { z } from "zod";
import { GalleryMetadataValidationError } from "../types";

/**
 * Validates that the date string represents a real calendar date.
 * Zod's regex only checks format; this check catches values like 2025-02-30.
 */
function isRealDate(value: string): boolean {
  const d = new Date(value);
  return !isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

const GalleryMetadataSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/, "slug override must match ^[a-z0-9-]+$")
    .optional(),
  eventName: z.string().min(1, "eventName must be a non-empty string"),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "eventDate must be YYYY-MM-DD")
    .refine(isRealDate, "eventDate must be a real calendar date"),
  description: z.string().optional(),
  coverImage: z.string().optional(),
  published: z.boolean({ required_error: "published is required and must be an explicit boolean" }),
  order: z.number().int().min(0, "order must be a non-negative integer").optional(),
});

export type ValidatedGalleryMetadata = z.infer<typeof GalleryMetadataSchema>;

/**
 * Parses and validates raw gallery.json content.
 * Throws GalleryMetadataValidationError on failure so the orchestrator can
 * skip this gallery and append a structured error to sync_logs.
 */
export function validateGalleryMetadata(raw: unknown, folderName: string): ValidatedGalleryMetadata {
  const result = GalleryMetadataSchema.safeParse(raw);

  if (!result.success) {
    const details = result.error.errors.map((e) => `${e.path.join(".") || "root"}: ${e.message}`).join("; ");
    throw new GalleryMetadataValidationError(folderName, details);
  }

  return result.data;
}
