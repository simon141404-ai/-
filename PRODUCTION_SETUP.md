# পরিসর — Production setup checklist

## Supabase project
Project ref: `fimhtrygwxnattglwxih`

The initial database migration and seed have been applied:
- 12 knowledge pillars
- 140 topics
- Empty posts table, ready for real editorial content
- Row Level Security enabled on the application tables
- Public `editorial-media` Storage bucket with admin-only write policies

## Public environment variables
Set these in the hosting provider (do not commit real secrets):
```env
VITE_SUPABASE_URL=https://fimhtrygwxnattglwxih.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
VITE_SITE_URL=https://your-domain.com
```

The Supabase publishable key is a public browser key. Never put a service-role or secret key in a Vite variable.

## Create the first administrator
1. In Supabase Dashboard > Authentication > Users, create an email/password user.
2. Copy the user's email.
3. In SQL Editor, run the following after replacing the email:
```sql
insert into public.admin_users (user_id, email, display_name, role, is_active)
select id, email, 'পরিসর মালিক', 'owner', true
from auth.users
where lower(email) = lower('YOUR_ADMIN_EMAIL')
on conflict (user_id) do update
set email = excluded.email,
    display_name = excluded.display_name,
    role = 'owner',
    is_active = true;
```

## Important implementation status
The repository currently contains a feature branch with a Supabase REST/Auth client foundation. The existing content CRUD still uses browser localStorage. Do not treat the site as production-ready until the data-store adapter is migrated to Supabase and the build plus end-to-end tests pass.
