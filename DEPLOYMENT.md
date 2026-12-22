# পরিসর — Production deployment

## Architecture

- Frontend: Vite + TypeScript, deployed from GitHub to Vercel.
- Database/Auth: Supabase PostgreSQL and Supabase Auth.
- Media: Supabase Storage bucket `editorial-media`.
- Authorization: PostgreSQL Row Level Security (RLS), backed by `private.is_admin()` and active rows in `public.admin_users`.
- Browser configuration uses only the Supabase publishable key. No service-role key is required in the frontend.

## Vercel environment variables

Configure these for Production, Preview and Development:

```env
VITE_SUPABASE_URL=https://fimhtrygwxnattglwxih.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PROJECT_PUBLISHABLE_KEY
VITE_SITE_URL=https://porishor.vercel.app
```

The legacy `VITE_SUPABASE_ANON_KEY` is also accepted. Never expose `SUPABASE_SERVICE_ROLE_KEY` or a Supabase secret key to the browser.

## Supabase database

Apply these SQL files in order when creating a fresh project:

1. `supabase/migrations/001_schema.sql`
2. `supabase/seed.sql`
3. `supabase/migrations/20261222130836_porishor_owner_bootstrap.sql`
4. `supabase/migrations/20261222135400_add_post_cover_caption.sql`
5. `supabase/migrations/20261222141000_editorial_media_bucket_hardening.sql`
6. `supabase/migrations/20261222143000_newsletter_subscribers_rls.sql`

The schema migration creates the application tables and RLS rules. The storage migration creates/updates the public-read media bucket with a 5 MB limit and admin-only object writes. The database's `private.is_admin()` helper is not in an exposed API schema and has a fixed empty search path.

## Owner activation

The first administrator is allowlisted by the owner bootstrap trigger. Follow [OWNER_ACCOUNT_SETUP.md](./OWNER_ACCOUNT_SETUP.md) to send the Supabase Auth invitation. The owner must accept the email invitation and verify the address before the trigger creates the `owner` record in `public.admin_users`.

Do not manually share passwords or add public admin signup. An Auth account without an active admin row cannot use the CMS.

## Application behavior

- Public pages read published posts, active taxonomy, public media and public site settings through the Supabase Data API.
- Admin login uses Supabase Auth password sign-in and refresh-token renewal. The frontend revalidates the admin profile on startup.
- Admin create/update/delete actions for posts, taxonomy, media, contact messages and settings use the signed-in user's token.
- Newsletter signups use an insert-only public policy; subscriber emails are visible only to active admins. RLS remains the final authorization boundary.
- Contact form submissions use the public insert-only policy; visitors cannot read or manage submitted messages.
- Media files are uploaded to `editorial-media`; only admins can upload, replace or delete objects.
- Reader preferences, bookmarks and reading progress remain browser-local because they are individual reader preferences, not editorial CMS records.

## Build and verification

```bash
bun install --frozen-lockfile
bun run lint
bun run build
bun run preview
```

Vercel is configured with an SPA rewrite so direct visits and refreshes to client routes work. After each deployment, test the homepage, one article route, one pillar route, the contact form and the admin login route. Verify that public requests cannot read drafts or contact messages and that an authenticated non-admin cannot write editorial content.

## SEO and responsive layout

- The app updates route titles, descriptions, Open Graph/Twitter metadata and canonical URLs during client-side navigation.
- `public/robots.txt` excludes private/admin routes and points to the canonical sitemap.
- `public/sitemap.xml` lists the current canonical public pages and pillar routes.
- The stylesheet uses responsive layouts and narrow-screen overflow safeguards. Test at 320 px, 375 px, 768 px and desktop widths before release.

## Current database content

The database initially contains the 12 pillars and 140 topics. The posts table is empty until editorial content is created and published through the admin editor. Existing local sample posts are used as a fallback only while the remote posts table is empty; they are not a replacement for a published database record.
