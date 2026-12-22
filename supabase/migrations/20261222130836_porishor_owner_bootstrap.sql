-- Porishor owner bootstrap: promote only the verified, explicitly allowlisted owner.
-- Applied to Supabase project fimhtrygwxnattglwxih.
create or replace function public.porishor_bootstrap_owner_from_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = 'simon141.404@gmail.com'
     and new.email_confirmed_at is not null then
    insert into public.admin_users (user_id, email, display_name, role, is_active)
    values (new.id, lower(new.email), 'পরিসর মালিক', 'owner', true)
    on conflict (user_id) do update
      set email = excluded.email,
          display_name = excluded.display_name,
          role = 'owner',
          is_active = true;
  end if;
  return new;
end;
$$;

revoke all on function public.porishor_bootstrap_owner_from_auth() from public, anon, authenticated;

drop trigger if exists porishor_owner_bootstrap on auth.users;
create trigger porishor_owner_bootstrap
after insert or update on auth.users
for each row
execute function public.porishor_bootstrap_owner_from_auth();
