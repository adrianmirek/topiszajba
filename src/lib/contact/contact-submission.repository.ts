import type { SupabaseClient } from "../../db/supabase.client";
import type { TablesInsert } from "../../db/database.types";
import type { ContactSubmissionDTO } from "../../types";

export type ContactSubmissionInsert = TablesInsert<"contact_submissions">;

/**
 * Inserts a new contact submission row and returns the created id and timestamp.
 * Throws the Supabase error on failure.
 */
export async function insertContactSubmission(
  supabase: SupabaseClient,
  data: ContactSubmissionInsert
): Promise<ContactSubmissionDTO> {
  const { data: row, error } = await supabase
    .from("contact_submissions")
    .insert(data)
    .select("id, created_at")
    .single();

  if (error) throw error;

  return row as ContactSubmissionDTO;
}
