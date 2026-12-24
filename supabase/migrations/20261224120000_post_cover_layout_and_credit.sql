-- Editorial controls for the article cover: layout width and photo credit.
alter table public.posts
  add column if not exists cover_layout text not null default 'full',
  add column if not exists cover_credit text not null default '';

alter table public.posts
  drop constraint if exists posts_cover_layout_check;

alter table public.posts
  add constraint posts_cover_layout_check check (cover_layout in ('full', 'column'));

comment on column public.posts.cover_layout is
  'Cover width on the article page: full (edge-to-edge editorial plate) or column (inside the reading column).';
comment on column public.posts.cover_credit is
  'Optional photo credit, rendered right-aligned next to the caption.';
