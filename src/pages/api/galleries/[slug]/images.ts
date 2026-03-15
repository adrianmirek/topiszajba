import type { APIRoute } from "astro";
import { z } from "zod";
import { listGalleryImages } from "../../../../lib/galleries.service";
import type { ApiErrorResponse } from "../../../../types";

const querySchema = z.object({
  limit: z
    .string()
    .optional()
    .default("25")
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(1, "Query parameter 'limit' must be a positive integer no greater than 100.")
        .max(100, "Query parameter 'limit' must be a positive integer no greater than 100.")
    ),
  cursor: z
    .string()
    .optional()
    .default("0")
    .transform(Number)
    .pipe(z.number().int().min(0, "Query parameter 'cursor' must be a non-negative integer.")),
});

export const GET: APIRoute = async ({ locals, params, url }) => {
  const slug = params.slug ?? "";

  const raw = {
    limit: url.searchParams.get("limit") ?? undefined,
    cursor: url.searchParams.get("cursor") ?? undefined,
  };

  const parsed = querySchema.safeParse(raw);

  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    const body: ApiErrorResponse = { error: { code: "INVALID_PARAMETER", message } };
    return Response.json(body, { status: 400 });
  }

  try {
    const result = await listGalleryImages(locals.supabase, slug, parsed.data);

    if (!result) {
      const body: ApiErrorResponse = { error: { code: "NOT_FOUND", message: "Gallery not found." } };
      return Response.json(body, { status: 404 });
    }

    return Response.json(result, { status: 200 });
  } catch (err) {
    console.error(`[GET /api/galleries/${slug}/images]`, err);
    const body: ApiErrorResponse = {
      error: { code: "INTERNAL_SERVER_ERROR", message: "An unexpected error occurred." },
    };
    return Response.json(body, { status: 500 });
  }
};
