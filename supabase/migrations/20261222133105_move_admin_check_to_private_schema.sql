-- Keep the admin authorization helper outside the exposed public API schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid()
      and is_active = true
      and role in ('owner', 'editor')
  );
$function$;

revoke all on function private.is_admin() from public, anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;

drop policy if exists admin_users_select on public.admin_users;
create policy admin_users_select on public.admin_users for select to authenticated using (private.is_admin());

drop policy if exists contact_admin_select on public.contact_messages;
create policy contact_admin_select on public.contact_messages for select to authenticated using (private.is_admin());
drop policy if exists contact_admin_update on public.contact_messages;
create policy contact_admin_update on public.contact_messages for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists contact_admin_delete on public.contact_messages;
create policy contact_admin_delete on public.contact_messages for delete to authenticated using (private.is_admin());

drop policy if exists media_admin_insert on public.media;
create policy media_admin_insert on public.media for insert to authenticated with check (private.is_admin());
drop policy if exists media_admin_update on public.media;
create policy media_admin_update on public.media for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists media_admin_delete on public.media;
create policy media_admin_delete on public.media for delete to authenticated using (private.is_admin());

drop policy if exists pillars_admin_insert on public.pillars;
create policy pillars_admin_insert on public.pillars for insert to authenticated with check (private.is_admin());
drop policy if exists pillars_admin_update on public.pillars;
create policy pillars_admin_update on public.pillars for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists pillars_admin_delete on public.pillars;
create policy pillars_admin_delete on public.pillars for delete to authenticated using (private.is_admin());
drop policy if exists pillars_public_read on public.pillars;
create policy pillars_public_read on public.pillars for select to anon, authenticated using (is_active = true or private.is_admin());

drop policy if exists topics_admin_insert on public.topics;
create policy topics_admin_insert on public.topics for insert to authenticated with check (private.is_admin());
drop policy if exists topics_admin_update on public.topics;
create policy topics_admin_update on public.topics for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists topics_admin_delete on public.topics;
create policy topics_admin_delete on public.topics for delete to authenticated using (private.is_admin());
drop policy if exists topics_public_read on public.topics;
create policy topics_public_read on public.topics for select to anon, authenticated using (is_active = true or private.is_admin());

drop policy if exists posts_admin_insert on public.posts;
create policy posts_admin_insert on public.posts for insert to authenticated with check (private.is_admin());
drop policy if exists posts_admin_update on public.posts;
create policy posts_admin_update on public.posts for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists posts_admin_delete on public.posts;
create policy posts_admin_delete on public.posts for delete to authenticated using (private.is_admin());
drop policy if exists posts_public_read on public.posts;
create policy posts_public_read on public.posts for select to anon, authenticated using (status = 'published' or private.is_admin());

drop policy if exists post_views_admin_insert on public.post_views;
create policy post_views_admin_insert on public.post_views for insert to authenticated with check (private.is_admin());
drop policy if exists post_views_admin_update on public.post_views;
create policy post_views_admin_update on public.post_views for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists post_views_admin_delete on public.post_views;
create policy post_views_admin_delete on public.post_views for delete to authenticated using (private.is_admin());

drop policy if exists site_settings_admin_insert on public.site_settings;
create policy site_settings_admin_insert on public.site_settings for insert to authenticated with check (private.is_admin());
drop policy if exists site_settings_admin_update on public.site_settings;
create policy site_settings_admin_update on public.site_settings for update to authenticated using (private.is_admin()) with check (private.is_admin());
drop policy if exists site_settings_admin_delete on public.site_settings;
create policy site_settings_admin_delete on public.site_settings for delete to authenticated using (private.is_admin());

drop policy if exists editorial_media_admin_insert on storage.objects;
create policy editorial_media_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'editorial-media' and private.is_admin());
drop policy if exists editorial_media_admin_update on storage.objects;
create policy editorial_media_admin_update on storage.objects for update to authenticated using (bucket_id = 'editorial-media' and private.is_admin()) with check (bucket_id = 'editorial-media' and private.is_admin());
drop policy if exists editorial_media_admin_delete on storage.objects;
create policy editorial_media_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'editorial-media' and private.is_admin());

create index if not exists idx_media_uploaded_by on public.media(uploaded_by);
create index if not exists idx_posts_cover_image_id on public.posts(cover_image_id);
alter extension pg_trgm set schema extensions;
