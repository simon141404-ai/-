# পরিসর — Admin Owner activation

The project has a verified-email bootstrap rule for the single allowlisted owner:
`simon141.404@gmail.com`.

## What is provisioned
- A database trigger watches Supabase Auth user creation/updates.
- It creates an `owner` row in `public.admin_users` only when the exact allowlisted email has a non-null `email_confirmed_at`.
- The trigger function has a fixed empty search_path and no EXECUTE permission for public, anon or authenticated roles.
- Other signups never receive an admin role.

## Activate the owner account
1. Open the Supabase project Authentication > Users page:
   https://supabase.com/dashboard/project/fimhtrygwxnattglwxih/auth/users
2. Choose **Add user** and select **Send invitation** (not a manually confirmed password account).
3. Invite only `simon141.404@gmail.com`.
4. Open the invitation email in that mailbox and accept it. Choose a private password in the Supabase flow; do not send it through chat or commit it.
5. After Supabase marks the email verified, the database trigger automatically inserts the owner record.
6. Verify in SQL Editor:
```sql
select user_id, email, display_name, role, is_active
from public.admin_users
where lower(email) = lower('simon141.404@gmail.com');
```

## App login configuration
Set these on the hosting provider:
```env
VITE_SUPABASE_URL=https://fimhtrygwxnattglwxih.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
VITE_SITE_URL=https://your-production-domain.example
```
The app's production login checks Supabase Auth and then requires an active row in `public.admin_users`. A valid Auth account without that row is not an administrator.

Never put a Supabase service-role or secret key in a `VITE_*` variable.
