-- =============================================================================
-- Porishor (পরিসর) — Bangla Knowledge & Content Hub
-- PostgreSQL / Supabase Migration Schema (001_schema.sql)
-- =============================================================================

create extension if not exists "pgcrypto";
create schema if not exists extensions;
create extension if not exists "pg_trgm" with schema extensions;
alter extension pg_trgm set schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Admin Roles & Authorization Helper
-- -----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role text not null check (role in ('owner', 'editor')) default 'owner',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create schema if not exists private;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
      and is_active = true
      and role in ('owner', 'editor')
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;


-- -----------------------------------------------------------------------------
-- 2. Pillars (12 Core Knowledge Pillars)
-- -----------------------------------------------------------------------------
create table if not exists public.pillars (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_bn text not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pillars_sort on public.pillars (sort_order, is_active);

-- -----------------------------------------------------------------------------
-- 3. Topics (140 Topics Mapped to Primary Pillar)
-- -----------------------------------------------------------------------------
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id) on delete restrict,
  slug text not null unique,
  name_en text not null,
  name_bn text not null,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_topics_pillar on public.topics (pillar_id, is_active);
create index if not exists idx_topics_name_trgm on public.topics using gin (name_bn extensions.gin_trgm_ops);

-- -----------------------------------------------------------------------------
-- 4. Media Library (EXIF stripped prior to upload; alt_text required)
-- -----------------------------------------------------------------------------
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  public_url text not null,
  alt_text text not null check (char_length(trim(alt_text)) >= 3),
  width integer,
  height integer,
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg', 'image/png', 'image/avif')),
  file_size_bytes integer,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. Posts (Articles & Guides)
-- -----------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null,
  body_html text not null,
  pillar_id uuid not null references public.pillars(id) on delete restrict,
  topic_id uuid not null references public.topics(id) on delete restrict,
  cover_image_id uuid references public.media(id) on delete set null,
  cover_alt text not null default '',
  cover_caption text not null default '',
  author_name text not null default 'সম্পাদনা পর্ষদ',
  status text not null check (status in ('draft', 'scheduled', 'published', 'archived')) default 'draft',
  is_featured boolean not null default false,
  featured_order integer,
  word_count integer not null default 0,
  reading_minutes integer not null default 1,
  published_at timestamptz,
  scheduled_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  search_vector tsvector
);

-- Normalize Unicode NFC and update search_vector for Bangla + English matching
create or replace function public.posts_search_trigger()
returns trigger
language plpgsql
as $$
begin
  new.title := normalize(new.title, NFC);
  new.summary := normalize(new.summary, NFC);
  new.body_html := normalize(new.body_html, NFC);
  new.updated_at := now();
  new.search_vector :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.summary, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(regexp_replace(new.body_html, '<[^>]+>', ' ', 'g'), '')), 'C');
  return new;
end;
$$;

drop trigger if exists trg_posts_search on public.posts;
create trigger trg_posts_search
  before insert or update on public.posts
  for each row execute function public.posts_search_trigger();

create index if not exists idx_posts_status_pub on public.posts (status, published_at desc, id desc);
create index if not exists idx_posts_pillar_pub on public.posts (pillar_id, status, published_at desc);
create index if not exists idx_posts_topic_pub on public.posts (topic_id, status, published_at desc);
create index if not exists idx_posts_featured on public.posts (is_featured, featured_order asc) where status = 'published';
create index if not exists idx_posts_search_gin on public.posts using gin (search_vector);
create index if not exists idx_posts_title_trgm on public.posts using gin (title extensions.gin_trgm_ops);

-- -----------------------------------------------------------------------------
-- 6. Daily Aggregated Post Views (Avoids write contention on posts table)
-- -----------------------------------------------------------------------------
create table if not exists public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  view_day date not null default (timezone('Asia/Dhaka', now()))::date,
  view_count integer not null default 0,
  primary key (post_id, view_day)
);

create or replace function public.increment_post_view(target_post_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  dhaka_day date := (timezone('Asia/Dhaka', now()))::date;
begin
  if not exists (
    select 1 from public.posts where id = target_post_id and status = 'published'
  ) then
    return;
  end if;

  insert into public.post_views (post_id, view_day, view_count)
  values (target_post_id, dhaka_day, 1)
  on conflict (post_id, view_day)
  do update set view_count = public.post_views.view_count + 1;
end;
$;

revoke all on function public.increment_post_view(uuid) from public, anon, authenticated;
grant execute on function public.increment_post_view(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 7. Contact Messages (Anon Insert Only; Admin Read/Manage)
-- -----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null check (char_length(trim(sender_name)) between 2 and 120),
  sender_email text not null check (sender_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject text not null default 'সাধারণ মতামত',
  message text not null check (char_length(trim(message)) between 10 and 5000),
  is_read boolean not null default false,
  spam_flag boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_created on public.contact_messages (created_at desc);

-- -----------------------------------------------------------------------------
-- 8. Site Settings (Key-Value Configuration)
-- -----------------------------------------------------------------------------
create table if not exists public.site_settings (
  setting_key text primary key,
  setting_value jsonb not null,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.admin_users enable row level security;
alter table public.pillars enable row level security;
alter table public.topics enable row level security;
alter table public.media enable row level security;
alter table public.posts enable row level security;
alter table public.post_views enable row level security;
alter table public.contact_messages enable row level security;
alter table public.site_settings enable row level security;

-- admin_users: only admins can view/manage
create policy "admin_users_select" on public.admin_users
  for select using (private.is_admin());

-- pillars: public can read active; admin full access
create policy "pillars_public_read" on public.pillars
  for select using (is_active = true or private.is_admin());
create policy "pillars_admin_write" on public.pillars
  for all using (private.is_admin()) with check (private.is_admin());

-- topics: public can read active; admin full access
create policy "topics_public_read" on public.topics
  for select using (is_active = true or private.is_admin());
create policy "topics_admin_write" on public.topics
  for all using (private.is_admin()) with check (private.is_admin());

-- media: public read for cover display; admin write
create policy "media_public_read" on public.media
  for select using (true);
create policy "media_admin_write" on public.media
  for all using (private.is_admin()) with check (private.is_admin());

-- posts: public reads only published posts; admin full CRUD
create policy "posts_public_read" on public.posts
  for select using (status = 'published' or private.is_admin());
create policy "posts_admin_write" on public.posts
  for all using (private.is_admin()) with check (private.is_admin());

-- post_views: public reads aggregated totals; increment via RPC; admin manages
create policy "post_views_public_read" on public.post_views
  for select using (true);
create policy "post_views_admin_write" on public.post_views
  for all using (private.is_admin()) with check (private.is_admin());

-- contact_messages: anonymous insert only; strictly admin read/update/delete
create policy "contact_public_insert" on public.contact_messages
  for insert with check (spam_flag = false);
create policy "contact_admin_select" on public.contact_messages
  for select using (private.is_admin());
create policy "contact_admin_update" on public.contact_messages
  for update using (private.is_admin()) with check (private.is_admin());
create policy "contact_admin_delete" on public.contact_messages
  for delete using (private.is_admin());

-- site_settings: public read; admin write
create policy "site_settings_public_read" on public.site_settings
  for select using (true);
create policy "site_settings_admin_write" on public.site_settings
  for all using (private.is_admin()) with check (private.is_admin());

-- Supabase Storage bucket reminder (run in Storage SQL setup):
-- insert into storage.buckets (id, name, public) values ('editorial-media', 'editorial-media', true)
-- on conflict (id) do nothing;
