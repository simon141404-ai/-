-- Newsletter signup storage for Porishor.
-- Public visitors receive INSERT only; only active admins can read/manage the email list.
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (
    email = lower(btrim(email))
    and char_length(email) between 6 and 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'
  ),
  source text not null default 'homepage' check (source in ('homepage', 'footer')),
  is_active boolean not null default true,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

alter table public.newsletter_subscribers enable row level security;
revoke all on table public.newsletter_subscribers from public, anon, authenticated;
grant insert on table public.newsletter_subscribers to anon, authenticated;
grant select, update, delete on table public.newsletter_subscribers to authenticated;

drop policy if exists newsletter_public_subscribe on public.newsletter_subscribers;
create policy newsletter_public_subscribe
  on public.newsletter_subscribers
  for insert
  to anon, authenticated
  with check (is_active = true and unsubscribed_at is null);

drop policy if exists newsletter_admin_select on public.newsletter_subscribers;
create policy newsletter_admin_select
  on public.newsletter_subscribers
  for select
  to authenticated
  using (private.is_admin());

drop policy if exists newsletter_admin_update on public.newsletter_subscribers;
create policy newsletter_admin_update
  on public.newsletter_subscribers
  for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists newsletter_admin_delete on public.newsletter_subscribers;
create policy newsletter_admin_delete
  on public.newsletter_subscribers
  for delete
  to authenticated
  using (private.is_admin());

create index if not exists idx_newsletter_active_subscribers
  on public.newsletter_subscribers (subscribed_at desc)
  where is_active = true;
