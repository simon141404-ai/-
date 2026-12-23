-- -----------------------------------------------------------------------------
-- Post view totals
--
-- public.post_views keeps one row per post per Dhaka day, which is what the
-- dashboard graphs. Reading a total used to mean summing every daily row on the
-- client on each page load, and nothing ever wrote a view: increment_post_view()
-- was only executable by service_role, so the browser could not call it.
--
-- This adds the denormalised total on public.posts, backfills it from the daily
-- rows, keeps the pair in sync inside increment_post_view(), and lets the
-- publishable (anon) key call it - the function itself only ever adds 1 to a
-- published post, so it is safe to expose.
-- -----------------------------------------------------------------------------

alter table public.posts
  add column if not exists views integer not null default 0;

-- Backfill only where a total is still missing, so re-running is harmless.
update public.posts p
set views = coalesce((
  select sum(v.view_count)::integer
  from public.post_views v
  where v.post_id = p.id
), 0)
where p.views = 0;

create index if not exists posts_views_idx on public.posts (views desc);

-- The return type changes from void to integer, which create-or-replace refuses.
drop function if exists public.increment_post_view(uuid);

create or replace function public.increment_post_view(target_post_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  dhaka_day date := (timezone('Asia/Dhaka', now()))::date;
  new_total integer;
begin
  if not exists (
    select 1 from public.posts where id = target_post_id and status = 'published'
  ) then
    return null;
  end if;

  insert into public.post_views (post_id, view_day, view_count)
  values (target_post_id, dhaka_day, 1)
  on conflict (post_id, view_day)
  do update set view_count = public.post_views.view_count + 1;

  update public.posts
  set views = views + 1
  where id = target_post_id
  returning views into new_total;

  return new_total;
end;
$$;

revoke all on function public.increment_post_view(uuid) from public;
grant execute on function public.increment_post_view(uuid) to anon, authenticated, service_role;
