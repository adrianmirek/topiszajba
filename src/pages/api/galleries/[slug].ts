import type { APIRoute } from "astro";
import { getGalleryBySlug } from "../../../lib/galleries.service";
import type { ApiErrorResponse } from "../../../types";

const SLUG_PATTERN = /^[a-z0-9-]+$/;

export const GET: APIRoute = async ({ locals, params }) => {
  const slug = params.slug ?? "";

  if (!SLUG_PATTERN.test(slug)) {
    const body: ApiErrorResponse = {
      error: {
        code: "NOT_FOUND",
        message: "Gallery not found.",
      },
    };
    return Response.json(body, { status: 404 });
  }

  try {
    const gallery = await getGalleryBySlug(locals.supabase, slug);

    if (!gallery) {
      const body: ApiErrorResponse = { error: { code: "NOT_FOUND", message: "Gallery not found." } };
      return Response.json(body, { status: 404 });
    }

    return Response.json(gallery, { status: 200 });
  } catch (err) {
    console.error(`[GET /api/galleries/${slug}]`, err);
    const body: ApiErrorResponse = {
      error: { code: "INTERNAL_SERVER_ERROR", message: "An unexpected error occurred." },
    };
    return Response.json(body, { status: 500 });
  }
};
