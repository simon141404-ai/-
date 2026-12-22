-- Production Storage setup for Porishor's editorial media library.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'editorial-media',
  'editorial-media',
  true,
  5242880,
  array['image/webp', 'image/jpeg', 'image/png', 'image/avif']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists editorial_media_public_read on storage.objects;
drop policy if exists editorial_media_admin_insert on storage.objects;
drop policy if exists editorial_media_admin_update on storage.objects;
drop policy if exists editorial_media_admin_delete on storage.objects;

create policy editorial_media_public_read
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'editorial-media');

create policy editorial_media_admin_insert
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'editorial-media' and private.is_admin());

create policy editorial_media_admin_update
  on storage.objects for update
  to authenticated
  using (bucket_id = 'editorial-media' and private.is_admin())
  with check (bucket_id = 'editorial-media' and private.is_admin());

create policy editorial_media_admin_delete
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'editorial-media' and private.is_admin());

ALTER FUNCTION public.increment_post_view(uuid) SET search_path = '';
REVOKE ALL ON FUNCTION public.increment_post_view(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_post_view(uuid) TO service_role;
