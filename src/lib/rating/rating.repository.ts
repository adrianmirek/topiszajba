import type { SupabaseClient } from "../../db/supabase.client";
import type { TablesInsert } from "../../db/database.types";
import type { RatingDTO } from "../../types";

export type RatingInsert = TablesInsert<"ratings">;

/**
 * Inserts a new rating row and returns the created id and timestamp.
 * Throws the Supabase error on failure.
 */
export async function insertRating(supabase: SupabaseClient, data: RatingInsert): Promise<RatingDTO> {
  const { data: row, error } = await supabase.from("ratings").insert(data).select("id, created_at").single();

  if (error) throw error;

  return row as RatingDTO;
}
