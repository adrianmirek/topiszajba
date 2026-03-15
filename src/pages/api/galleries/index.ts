import type { APIRoute } from "astro";
import { z } from "zod";
import { listGalleries } from "../../../lib/galleries.service";
import type { ApiErrorResponse } from "../../../types";

const querySchema = z.object({
  page: z
    .string()
    .optional()
    .default("1")
    .transform(Number)
    .pipe(z.number().int().min(1, "Query parameter 'page' must be a positive integer.")),
  limit: z
    .string()
    .optional()
    .default("20")
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .min(1, "Query parameter 'limit' must be a positive integer no greater than 50.")
        .max(50, "Query parameter 'limit' must be a positive integer no greater than 50.")
    ),
});

export const GET: APIRoute = async ({ locals, url }) => {
  const raw = {
    page: url.searchParams.get("page") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
  };

  const parsed = querySchema.safeParse(raw);

  if (!parsed.success) {
    const message = parsed.error.errors[0].message;
    const body: ApiErrorResponse = { error: { code: "INVALID_PARAMETER", message } };
    return Response.json(body, { status: 400 });
  }

  try {
    const result = await listGalleries(locals.supabase, parsed.data);
    return Response.json(result, { status: 200 });
  } catch (err) {
    console.error("[GET /api/galleries]", err);
    const body: ApiErrorResponse = {
      error: { code: "INTERNAL_SERVER_ERROR", message: "An unexpected error occurred." },
    };
    return Response.json(body, { status: 500 });
  }
};
