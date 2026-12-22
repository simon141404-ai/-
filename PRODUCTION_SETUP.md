# পরিসর — Production setup status

## Connected services

- Supabase project: `fimhtrygwxnattglwxih`
- Supabase URL: `https://fimhtrygwxnattglwxih.supabase.co`
- Vercel project: `porishor`
- GitHub repository: `simon141404-ai/-`
- Production domain: `https://porishor.vercel.app`

## Database state

The Supabase project contains:
- 12 knowledge pillars
- 140 topics
- RLS enabled on the application tables
- `private.is_admin()` used by admin RLS policies
- Public-read / admin-write `editorial-media` Storage bucket
- Verified-email owner bootstrap trigger
- `newsletter_subscribers` table with public insert-only access and admin-only read/manage policies

The posts, media and admin-user tables are currently empty until the owner accepts the invitation and creates content. The frontend displays its bundled sample articles only as a fallback while the remote posts table is empty.

## Vercel environment

The Vercel project has these public variables configured for Production, Preview and Development:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_SITE_URL`

Do not add a service-role key to Vite variables.

## Required owner action

Use [OWNER_ACCOUNT_SETUP.md](./OWNER_ACCOUNT_SETUP.md) to send the Supabase Auth invitation to the allowlisted owner email. Accepting and verifying the email is required before Admin login becomes available.

## Ongoing validation

Run `bun run lint` and `bun run build`; then test public article reads, admin writes, image uploads, contact message submission, route refresh and mobile widths before promoting a Preview build to Production.
