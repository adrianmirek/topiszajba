-- =====================================================================
-- Migration: Create Ratings Table
-- =====================================================================
-- Purpose: Store user ratings for the app
--
-- Tables Created:
--   - public.ratings (user ratings with 1-5 stars)
--
-- Schema Version: 1.0.0
-- Created: 2026-02-23
-- =====================================================================

-- =====================================================================
-- Step 1: Create Ratings Table
-- =====================================================================

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  score smallint not null check (score >= 1 and score <= 5),
  comment text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Add indexes
create index idx_ratings_user_id on public.ratings(user_id);
create index idx_ratings_created_at on public.ratings(created_at desc);
create index idx_ratings_score on public.ratings(score);

-- Add comments
comment on table public.ratings is 'User ratings for the app';
comment on column public.ratings.id is 'Unique rating identifier';
comment on column public.ratings.user_id is 'User who submitted the rating (nullable for anonymous users)';
comment on column public.ratings.score is 'Rating score from 1 to 5 stars';
comment on column public.ratings.comment is 'Optional comment from the user';
comment on column public.ratings.created_at is 'Timestamp when rating was created';

-- =====================================================================
-- Step 2: Row Level Security (RLS)
-- =====================================================================

-- Enable RLS
alter table public.ratings enable row level security;

-- Policy: Allow anonymous and authenticated users to insert ratings
create policy "Anyone can insert ratings"
  on public.ratings
  for insert
  to anon, authenticated
  with check (true);

-- Policy: Anyone can view ratings
create policy "Anyone can view ratings"
  on public.ratings
  for select
  to anon, authenticated
  using (true);

-- Policy: Service role has full access
create policy "Service role has full access"
  on public.ratings
  for all
  to service_role
  using (true)
  with check (true);
