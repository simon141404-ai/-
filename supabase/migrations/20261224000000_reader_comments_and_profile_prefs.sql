-- =============================================================================
-- Reader comments + profile preferences
-- Run this once in Supabase → SQL Editor (or `supabase db push`).
-- Safe to re-run: every statement is guarded.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Comments on articles
-- -----------------------------------------------------------------------------
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'পাঠক',
  author_email text not null,
  body text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint post_comments_body_length check (char_length(btrim(body)) between 2 and 2000)
);

create index if not exists post_comments_post_idx
  on public.post_comments (post_id, status, created_at);
create index if not exists post_comments_user_idx
  on public.post_comments (user_id, created_at desc);

alter table public.post_comments enable row level security;

-- Readers see approved comments only; authors still see their own pending row
-- through the API, which runs with the service role.
drop policy if exists "Approved comments are public" on public.post_comments;
create policy "Approved comments are public"
  on public.post_comments for select
  to anon, authenticated
  using (status = 'approved' or (select auth.uid()) = user_id);

drop policy if exists "Readers write their own comments" on public.post_comments;
create policy "Readers write their own comments"
  on public.post_comments for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Readers delete their own comments" on public.post_comments;
create policy "Readers delete their own comments"
  on public.post_comments for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Admins moderate comments" on public.post_comments;
create policy "Admins moderate comments"
  on public.post_comments for all
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

grant select on public.post_comments to anon, authenticated;
grant insert, update, delete on public.post_comments to authenticated;

create or replace function private.touch_post_comments_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists post_comments_touch_updated_at on public.post_comments;
create trigger post_comments_touch_updated_at
  before update on public.post_comments
  for each row execute function private.touch_post_comments_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Profile preferences used by /profile
-- -----------------------------------------------------------------------------
alter table public.reader_profiles
  add column if not exists bio text,
  add column if not exists newsletter_opt_in boolean not null default true,
  add column if not exists notify_on_reply boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

-- -----------------------------------------------------------------------------
-- 3. Newsletter
--    Unsubscribe links are signed with NEWSLETTER_SECRET, so no token has to be
--    stored. This optional column is only for rotating a per-subscriber token
--    later; the API works with or without it.
-- -----------------------------------------------------------------------------
alter table public.newsletter_subscribers
  add column if not exists unsubscribe_token text;

create index if not exists newsletter_subscribers_active_idx
  on public.newsletter_subscribers (is_active, subscribed_at desc);
