import type { SupabaseClient } from "../db/supabase.client";
import type {
  GalleryDTO,
  ImageDTO,
  GalleriesQueryParams,
  GalleryImagesQueryParams,
  PaginatedGalleriesResponse,
  PaginatedImagesResponse,
} from "../types";

/**
 * Resolves a Supabase Storage relative path to a fully-qualified public HTTPS URL.
 * The bucket name is always "images".
 */
function resolvePublicUrl(supabase: SupabaseClient, path: string): string {
  const { data } = supabase.storage.from("images").getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Maps a raw DB gallery row (with optional joined cover image path) to a GalleryDTO.
 * cover_image_url is resolved from the joined thumbnail_path if present.
 */
function toGalleryDTO(
  supabase: SupabaseClient,
  row: {
    id: string;
    slug: string;
    event_name: string;
    event_date: string;
    description: string | null;
    image_count: number;
    sort_order: number | null;
    created_at: string;
    updated_at: string;
    cover_image: { thumbnail_path: string } | null;
  }
): GalleryDTO {
  return {
    id: row.id,
    slug: row.slug,
    event_name: row.event_name,
    event_date: row.event_date,
    description: row.description,
    image_count: row.image_count,
    sort_order: row.sort_order,
    created_at: row.created_at,
    updated_at: row.updated_at,
    cover_image_url: row.cover_image ? resolvePublicUrl(supabase, row.cover_image.thumbnail_path) : null,
  };
}

/**
 * Maps a raw DB image row to an ImageDTO, resolving storage paths to public URLs.
 */
function toImageDTO(
  supabase: SupabaseClient,
  row: {
    id: string;
    gallery_id: string;
    filename: string;
    sort_order: number;
    thumbnail_path: string;
    thumbnail_width: number;
    thumbnail_height: number;
    display_path: string;
    display_width: number;
    display_height: number;
    created_at: string;
  }
): ImageDTO {
  return {
    id: row.id,
    gallery_id: row.gallery_id,
    filename: row.filename,
    sort_order: row.sort_order,
    thumbnail_url: resolvePublicUrl(supabase, row.thumbnail_path),
    thumbnail_width: row.thumbnail_width,
    thumbnail_height: row.thumbnail_height,
    display_url: resolvePublicUrl(supabase, row.display_path),
    display_width: row.display_width,
    display_height: row.display_height,
    created_at: row.created_at,
  };
}

/**
 * Returns a paginated list of published galleries, sorted by
 * sort_order NULLS LAST, event_date DESC — matching the DB index.
 *
 * RLS on the anon client ensures only published=true galleries are returned.
 */
export async function listGalleries(
  supabase: SupabaseClient,
  params: GalleriesQueryParams
): Promise<PaginatedGalleriesResponse> {
  const { page, limit } = params;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data, error, count } = await supabase
    .from("galleries")
    .select(
      `
      id, slug, event_name, event_date, description,
      image_count, sort_order, created_at, updated_at,
      cover_image:cover_image_id ( thumbnail_path )
      `,
      { count: "exact" }
    )
    .order("sort_order", { ascending: true, nullsFirst: false })
    .order("event_date", { ascending: false })
    .range(from, to);

  if (error) throw error;

  const total = count ?? 0;

  return {
    data: (data ?? []).map((row) => toGalleryDTO(supabase, row as Parameters<typeof toGalleryDTO>[1])),
    meta: {
      page,
      limit,
      total,
      has_next_page: from + limit < total,
    },
  };
}

/**
 * Returns a single published gallery by slug.
 * Returns null when the gallery does not exist or is not published (RLS hides it).
 */
export async function getGalleryBySlug(supabase: SupabaseClient, slug: string): Promise<GalleryDTO | null> {
  const { data, error } = await supabase
    .from("galleries")
    .select(
      `
      id, slug, event_name, event_date, description,
      image_count, sort_order, created_at, updated_at,
      cover_image:cover_image_id ( thumbnail_path )
      `
    )
    .eq("slug", slug)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null; // no rows
    throw error;
  }

  return toGalleryDTO(supabase, data as Parameters<typeof toGalleryDTO>[1]);
}

/**
 * Returns a cursor-paginated list of images for a published gallery.
 * The gallery is looked up by slug; returns null when not found/unpublished.
 * Images are ordered by sort_order ASC; pagination anchors on sort_order.
 */
export async function listGalleryImages(
  supabase: SupabaseClient,
  slug: string,
  params: GalleryImagesQueryParams
): Promise<PaginatedImagesResponse | null> {
  const { limit, cursor } = params;

  // Resolve the gallery id — RLS ensures it only matches published galleries.
  const { data: gallery, error: galleryError } = await supabase
    .from("galleries")
    .select("id")
    .eq("slug", slug)
    .single();

  if (galleryError) {
    if (galleryError.code === "PGRST116") return null;
    throw galleryError;
  }

  // Fetch limit+1 rows to detect whether a next page exists.
  const { data, error } = await supabase
    .from("images")
    .select(
      `
      id, gallery_id, filename, sort_order,
      thumbnail_path, thumbnail_width, thumbnail_height,
      display_path, display_width, display_height,
      created_at
      `
    )
    .eq("gallery_id", gallery.id)
    .gte("sort_order", cursor)
    .order("sort_order", { ascending: true })
    .limit(limit + 1);

  if (error) throw error;

  const rows = data ?? [];
  const hasNextPage = rows.length > limit;
  const pageRows = hasNextPage ? rows.slice(0, limit) : rows;
  const nextCursor = hasNextPage ? rows[limit].sort_order : null;

  return {
    data: pageRows.map((row) => toImageDTO(supabase, row as Parameters<typeof toImageDTO>[1])),
    meta: {
      limit,
      next_cursor: nextCursor,
      has_next_page: hasNextPage,
    },
  };
}
