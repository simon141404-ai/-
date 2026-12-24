-- =============================================================================
-- Author profiles, article tags and the pending-review status
-- Run this once in Supabase → SQL Editor (or `supabase db push`).
-- Safe to re-run: every statement is guarded.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Author profiles
-- -----------------------------------------------------------------------------
create table if not exists public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  role text not null default 'writer' check (role in ('admin', 'editor', 'writer')),
  bio text not null default '',
  photo_url text,
  twitter text,
  facebook text,
  website text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.authors enable row level security;

drop policy if exists "Author profiles are public" on public.authors;
create policy "Author profiles are public"
  on public.authors for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins manage authors" on public.authors;
create policy "Admins manage authors"
  on public.authors for all
  to authenticated
  using (exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid()) and au.is_active
  ))
  with check (exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid()) and au.is_active
  ));

-- -----------------------------------------------------------------------------
-- 2. Article tags
-- -----------------------------------------------------------------------------
alter table public.posts add column if not exists tags text[];

create index if not exists posts_tags_idx on public.posts using gin (tags);

-- -----------------------------------------------------------------------------
-- 3. Pending-review status alongside draft / scheduled / published / archived
-- -----------------------------------------------------------------------------
alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('draft', 'pending', 'scheduled', 'published', 'archived'));
