-- =============================================================
-- Migration: Initial schema for Topiszajba MVP
-- =============================================================

-- =============================================================
-- Extensions
-- =============================================================

create extension if not exists moddatetime schema extensions;

-- =============================================================
-- GALLERIES
-- Created before images to satisfy FK order.
-- cover_image_id FK is added after images table (circular dep).
-- =============================================================

create table galleries (
  id                       uuid        primary key default gen_random_uuid(),
  slug                     text        not null,
  event_name               text        not null,
  event_date               date        not null,
  description              text,
  cover_image_id           uuid,                          -- FK added below (deferred)
  image_count              integer     not null default 0,
  published                boolean     not null default false,
  sort_order               integer,                       -- nullable: null = date-based sort
  google_drive_folder_id   text        not null,          -- stable Drive folder ID (never changes)
  folder                   text        not null,          -- human-readable Drive path (for logs)
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  constraint galleries_slug_unique                    unique (slug),
  constraint galleries_google_drive_folder_id_unique  unique (google_drive_folder_id)
);

-- =============================================================
-- IMAGES
-- =============================================================

create table images (
  id                   uuid        primary key default gen_random_uuid(),
  gallery_id           uuid        not null references galleries (id) on delete cascade,
  original_drive_id    text        not null,              -- stable Drive file ID for deduplication
  filename             text        not null,
  thumbnail_path       text        not null,              -- relative storage path, e.g. images/{gallery_id}/thumbnails/{filename}.webp
  display_path         text        not null,              -- relative storage path, e.g. images/{gallery_id}/display/{filename}.webp
  thumbnail_width      integer     not null,
  thumbnail_height     integer     not null,
  display_width        integer     not null,
  display_height       integer     not null,
  thumbnail_size_bytes integer,
  display_size_bytes   integer,
  sort_order           integer     not null default 0,    -- rank derived from Drive modification date
  price                numeric(10, 2),                    -- null = not for sale (future purchase feature)
  currency             char(3)     default 'PLN',         -- ISO 4217, null when price is null
  watermark_url        text,                              -- reserved for future watermarking feature
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint images_original_drive_id_unique       unique (original_drive_id),
  constraint images_gallery_sort_order_unique      unique (gallery_id, sort_order),
  constraint images_sort_order_non_negative        check  (sort_order >= 0)
);

-- =============================================================
-- DEFERRED FK: galleries.cover_image_id -> images.id
-- DEFERRABLE INITIALLY DEFERRED allows the sync script to
-- INSERT gallery (cover_image_id = NULL), INSERT images,
-- then UPDATE galleries SET cover_image_id = <id> — all in
-- one transaction without violating the constraint mid-flight.
-- =============================================================

alter table galleries
  add constraint galleries_cover_image_id_fkey
  foreign key (cover_image_id)
  references images (id)
  on delete set null
  deferrable initially deferred;

-- =============================================================
-- SYNC LOGS
-- Persists each sync script execution for future admin panel.
-- =============================================================

create table sync_logs (
  id                uuid        primary key default gen_random_uuid(),
  started_at        timestamptz not null default now(),
  completed_at      timestamptz,
  galleries_added   integer     not null default 0,
  galleries_updated integer     not null default 0,
  images_added      integer     not null default 0,
  images_skipped    integer     not null default 0,
  errors            jsonb       not null default '[]'::jsonb,  -- [{file, gallery_id, error}]
  status            text        not null default 'running',
  created_at        timestamptz not null default now(),

  constraint sync_logs_status_check check (status in ('running', 'completed', 'failed'))
);

-- =============================================================
-- TRIGGER: updated_at — moddatetime extension
-- =============================================================

create trigger handle_updated_at_galleries
  before update on galleries
  for each row execute procedure extensions.moddatetime(updated_at);

create trigger handle_updated_at_images
  before update on images
  for each row execute procedure extensions.moddatetime(updated_at);

-- =============================================================
-- TRIGGER: image_count — auto-maintained on images INSERT/DELETE
-- =============================================================

create or replace function update_gallery_image_count()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    update galleries
      set image_count = image_count + 1
      where id = new.gallery_id;
  elsif tg_op = 'DELETE' then
    update galleries
      set image_count = image_count - 1
      where id = old.gallery_id;
  end if;
  return null;
end;
$$;

create trigger maintain_gallery_image_count
  after insert or delete on images
  for each row execute function update_gallery_image_count();

-- =============================================================
-- INDEXES
-- =============================================================

-- Gallery listing: published + date sort (primary sort path)
create index idx_galleries_published_date
  on galleries (event_date desc)
  where published = true;

-- Gallery listing: published + manual sort override fallback
create index idx_galleries_published_sort_order
  on galleries (sort_order nulls last, event_date desc)
  where published = true;

-- Slug lookup for page routing
create index idx_galleries_slug
  on galleries (slug);

-- Paginated image fetch within a gallery
create index idx_images_gallery_sort
  on images (gallery_id, sort_order);

-- Sync script deduplication check
create index idx_images_original_drive_id
  on images (original_drive_id);

-- =============================================================
-- ROW LEVEL SECURITY
-- service_role bypasses RLS entirely (used by sync script).
-- anon role is restricted to published content only.
-- =============================================================

alter table galleries  enable row level security;
alter table images     enable row level security;
alter table sync_logs  enable row level security;

-- Galleries: anon can only read published rows
create policy "anon can view published galleries"
  on galleries
  for select
  to anon
  using (published = true);

-- Images: anon can only read images whose gallery is published
create policy "anon can view images of published galleries"
  on images
  for select
  to anon
  using (
    exists (
      select 1
      from galleries
      where galleries.id = images.gallery_id
        and galleries.published = true
    )
  );

-- sync_logs: no public access (service_role only via RLS bypass)
