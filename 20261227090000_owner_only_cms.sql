-- Porishor CMS is single-owner by design: only simon141.404@gmail.com may write content.
-- Safe to run more than once. Paste into the Supabase SQL Editor.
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
      and lower(email) = 'simon141.404@gmail.com'
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

-- Any other admin row is demoted, so a stale editor cannot write either.
update public.admin_users
set is_active = false
where lower(email) <> 'simon141.404@gmail.com'
  and is_active = true;
