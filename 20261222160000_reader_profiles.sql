create table if not exists public.reader_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default 'পাঠক',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reader_profiles enable row level security;
create policy "Readers can view own profile" on public.reader_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "Readers can create own profile" on public.reader_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Readers can update own profile" on public.reader_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.reader_profiles to authenticated;
