import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient as _SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type SupabaseClient = _SupabaseClient<Database>;

/**
 * Creates a Supabase client for the public API using the anon key.
 * RLS policies on the database enforce data visibility — only published
 * galleries and their images are readable with this key.
 *
 * Call this once per request inside Astro middleware and attach the result
 * to `context.locals.supabase`.
 */
export function createSupabaseClient(supabaseUrl: string, anonKey: string): SupabaseClient {
  return createClient<Database>(supabaseUrl, anonKey, {
    auth: { persistSession: false },
  });
}
