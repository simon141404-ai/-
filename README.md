# পরিসর — বাংলা জ্ঞান ও পাঠের প্ল্যাটফর্ম

পরিসর একটি বাংলা জ্ঞান ও প্রবন্ধ প্ল্যাটফর্ম। এতে ১২টি জ্ঞানস্তম্ভ ও ১৪০টি বিষয়, বাংলা প্রবন্ধ, অনুসন্ধান, পাঠ-সংরক্ষণ এবং responsive reading experience রয়েছে।

## Features
- বাংলা editorial homepage, featured writing, latest/popular articles
- ১২টি pillar এবং ১৪০টি topic taxonomy
- লেখক directory ও প্রতিটি লেখকের পৃথক article archive
- Curated collections/reading series এবং per-writer archives
- Persistent newsletter subscription list with admin-only visibility
- Search, topic filters, article pages, table of contents and reading progress
- Save-for-later bookmarks, reading lists and reader preferences
- About, contact, editorial policy, privacy and terms pages
- Supabase Auth-based production admin login
- Supabase PostgreSQL persistence for posts, taxonomy, media metadata, contact messages and site settings
- Supabase Storage uploads for editorial media with admin-only write policies
- Row Level Security (RLS) for all application tables

## Run locally

Prerequisites: Node.js 20+ (or Bun).

```bash
cp .env.example .env
bun install --frozen-lockfile
bun run dev
```

The Vite development server runs on port 3000 by default. The local demo login exists only when running in development without Supabase environment variables.

## Verify

```bash
bun run lint
bun run build
bun run preview
```

## Supabase configuration

Set these public Vite variables in your local environment and Vercel project:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or legacy `VITE_SUPABASE_ANON_KEY`)
- `VITE_SITE_URL`

The frontend uses the publishable key and the signed-in user's access token. Never put a Supabase service-role or secret key in a `VITE_*` variable or browser bundle. Admin writes are authorized by RLS and the active `public.admin_users` row; client-side role data is never the security boundary.

See [DEPLOYMENT.md](./DEPLOYMENT.md) and [OWNER_ACCOUNT_SETUP.md](./OWNER_ACCOUNT_SETUP.md) for database setup and owner activation.

## Project structure

- `src/pages/` — homepage, article, taxonomy, search, saved, admin and static pages
- `src/components/` — shared navigation, UI and icons
- `src/services/` — data store, Supabase Auth/REST client and remote persistence adapter
- `src/data/` — pillar/topic taxonomy, sample posts and world datasets
- `src/assets/images/` — editorial image assets
- `src/utils/` — formatting, SEO metadata and RSS helpers
- `supabase/` — SQL migrations and seed scripts
- `public/` — static assets, sitemap and robots policy

## Deployment

The project is linked to Vercel through GitHub. Vercel builds the Vite app from the production branch. `vercel.json` rewrites direct client-side routes (such as `/post/example` and `/pillar/example`) to `index.html`. Update `public/sitemap.xml` and `public/robots.txt` whenever the canonical production domain changes.
