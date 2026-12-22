# পরিসর — Deployment & Supabase Integration

## Current implementation status

The Vite application builds successfully. The content experience currently uses seeded sample content and a browser-local data store (localStorage).

The Supabase SQL migration and seed files are prepared, but the current frontend data store is not yet wired to Supabase. Likewise, the admin login is a local development preview only. It is disabled in production builds until real Supabase Auth and server-enforced authorization are connected.

Do not treat the local admin preview, localStorage data, or the SQL schema alone as a production CMS.

## 1. Environment variables

Copy .env.example to .env and configure:

- VITE_SUPABASE_URL — public Supabase project URL
- VITE_SUPABASE_ANON_KEY — public anon/publishable key; protect data with RLS
- VITE_SITE_URL — final public website URL
- SUPABASE_SERVICE_ROLE_KEY — server-only secret; never expose to client-side code and never prefix it with VITE_

The current static frontend does not yet consume the Supabase variables for database or authentication operations.

## 2. Database schema and seed data

1. Open the Supabase SQL Editor.
2. Run supabase/migrations/001_schema.sql to create the database tables, indexes, RPC and Row Level Security policies.
3. Run supabase/seed.sql to insert the 12 pillars and 140 topics.
4. Create a public Storage bucket named editorial-media for article cover images.
5. Create an admin account in Supabase Authentication and add its user UUID to public.admin_users using the SQL example in the migration/deployment plan.

These steps prepare the backend schema; the frontend still needs a Supabase client/service layer before these records will appear in the site.

## 3. Build and run

Prerequisites: Bun (recommended) or Node.js.

    bun install --frozen-lockfile
    bun run lint
    bun run build
    bun run preview

Vite writes the production bundle to dist/.

## 4. Deployment and route fallback

Deploy the dist/ directory to a static host or CDN. Configure an SPA fallback so direct visits and page refreshes for routes such as /post/example, /pillar/example, /search and /admin/login serve index.html.

Update public/robots.txt and public/sitemap.xml with the final production domain before launch.

## 5. Production security checklist

- Integrate Supabase Auth in the login flow.
- Verify admin role and ownership on the server/database; never trust a role stored in localStorage or sessionStorage.
- Enforce Row Level Security on every private table and Storage policy.
- Replace the current localStorage data store with Supabase queries and mutations.
- Keep the service-role key exclusively in trusted server-side code.
- Review the privacy, terms, editorial and contact information before public release.
