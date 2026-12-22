-- Persist editorial cover captions alongside the post record.
alter table public.posts
  add column if not exists cover_caption text not null default '';

comment on column public.posts.cover_caption is
  'Optional editorial caption displayed with the cover image.';
