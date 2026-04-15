import { z } from "zod";
import type { SupabaseClient } from "../../db/supabase.client";
import { insertContactSubmission } from "./contact-submission.repository";
import type { ContactSubmissionDTO } from "../../types";

const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

export const contactSubmissionSchema = z.object({
  email: z.string().email("Invalid email address").max(255),
  description: z.string().min(10, "Description must be at least 10 characters").max(5000),
  attachment: z.instanceof(File).nullable().optional(),
});

export type ContactSubmissionInput = z.infer<typeof contactSubmissionSchema>;

/**
 * Validates the input, converts the optional attachment to base64, and
 * persists the contact submission to the database.
 */
export async function createContactSubmission(
  supabase: SupabaseClient,
  input: ContactSubmissionInput
): Promise<ContactSubmissionDTO> {
  let attachment_name: string | null = null;
  let attachment_data: string | null = null;
  let attachment_type: string | null = null;
  let attachment_size: number | null = null;

  if (input.attachment) {
    if (input.attachment.size > MAX_ATTACHMENT_BYTES) {
      throw new Error("File size exceeds the 2 MB limit.");
    }

    const buffer = await input.attachment.arrayBuffer();
    attachment_data = Buffer.from(buffer).toString("base64");
    attachment_name = input.attachment.name;
    attachment_type = input.attachment.type || null;
    attachment_size = input.attachment.size;
  }

  return insertContactSubmission(supabase, {
    email: input.email,
    description: input.description,
    attachment_name,
    attachment_data,
    attachment_type,
    attachment_size,
  });
}
