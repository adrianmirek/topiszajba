import { defineMiddleware } from "astro:middleware";
import { createSupabaseClient } from "../db/supabase.client";

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.supabase = createSupabaseClient(import.meta.env.SUPABASE_URL, import.meta.env.SUPABASE_KEY);

  const response = await next();

  if (context.url.pathname.startsWith("/api/")) {
    response.headers.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  }

  return response;
});
