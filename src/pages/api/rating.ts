import type { APIRoute } from "astro";
import { ratingSchema, createRating } from "../../lib/rating/rating.service";
import type { ApiErrorResponse, RatingResponse } from "../../types";

export const POST: APIRoute = async ({ locals, request }) => {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    const err: ApiErrorResponse = { error: { code: "INVALID_PARAMETER", message: "Invalid request body." } };
    return Response.json(err, { status: 400 });
  }

  const parsed = ratingSchema.safeParse(body);

  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    const err: ApiErrorResponse = { error: { code: "INVALID_PARAMETER", message } };
    return Response.json(err, { status: 400 });
  }

  const userId = (await locals.supabase.auth.getUser()).data.user?.id ?? null;

  try {
    const result = await createRating(locals.supabase, parsed.data, userId);
    const response: RatingResponse = { data: result };
    return Response.json(response, { status: 201 });
  } catch (err) {
    console.error("[POST /api/rating]", err);
    const body: ApiErrorResponse = {
      error: { code: "INTERNAL_SERVER_ERROR", message: "Failed to submit rating." },
    };
    return Response.json(body, { status: 500 });
  }
};
