import { z } from "zod";
import type { SupabaseClient } from "../../db/supabase.client";
import { insertRating } from "./rating.repository";
import type { RatingDTO } from "../../types";

export const ratingSchema = z.object({
  score: z.number().int().min(1, "Score must be at least 1").max(5, "Score must be at most 5"),
  comment: z.string().max(2000, "Comment must be at most 2000 characters").nullable().optional(),
});

export type RatingInput = z.infer<typeof ratingSchema>;

/**
 * Validates the input and persists the rating to the database.
 * Optionally associates the rating with the authenticated user.
 */
export async function createRating(
  supabase: SupabaseClient,
  input: RatingInput,
  userId?: string | null
): Promise<RatingDTO> {
  return insertRating(supabase, {
    score: input.score,
    comment: input.comment ?? null,
    user_id: userId ?? null,
  });
}
