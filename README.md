# পরিসর — বাংলা জ্ঞান ও পাঠের প্ল্যাটফর্ম

পরিসর একটি বাংলা জ্ঞান ও প্রবন্ধ প্ল্যাটফর্ম। এতে ১২টি জ্ঞানস্তম্ভ ও ১৪০টি বিষয়, বাংলা প্রবন্ধ, অনুসন্ধান, পাঠ-সংরক্ষণ এবং responsive reading experience রয়েছে।

## Features
- বাংলা editorial homepage, featured writing, latest/popular articles
- ১২টি pillar এবং ১৪০টি topic taxonomy
- লেখক directory ও প্রতিটি লেখকের পৃথক article archive
- Curated collections/reading series এবং per-writer archives
- One slim newsletter card above the footer, persisted for admin-only visibility
- Search, topic filters, article pages, table of contents and reading progress
- Splash loader: the mark draws itself (arcs trim on, page settles, sound bars breathe), then lifts away
- Thin top progress bar: route transitions and article scroll depth
- Save-for-later bookmarks, reading lists and a reader settings drawer (12 themes, 4 fonts, text size, line spacing)
- Article audio metadata, listen library and RSS feed
- Dynamic XML sitemap containing published article URLs
- About, contact, editorial policy, privacy and terms pages
- Supabase Auth-based production admin login
- Supabase PostgreSQL persistence for posts, taxonomy, media metadata, contact messages and site settings
- Supabase Storage uploads for editorial media with admin-only write policies
- Row Level Security (RLS) for all application tables

## Competitive audit
See [docs/COMPETITIVE_AUDIT.md](./docs/COMPETITIVE_AUDIT.md) for the section-by-section comparison with হয়তোবা and চিন্তাপরাধ, the verified strengths/gaps, and the prioritized product roadmap. The audit explicitly distinguishes source observations from tests that still require a real device or authenticated account.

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

The server-side `/sitemap.xml` function uses `SUPABASE_URL` (or `VITE_SUPABASE_URL`) and an anon/publishable key to list published article slugs. Never configure a service-role key for this public sitemap function.

See [DEPLOYMENT.md](./DEPLOYMENT.md) and [OWNER_ACCOUNT_SETUP.md](./OWNER_ACCOUNT_SETUP.md) for database setup and owner activation.

## Project structure

- `api/` — serverless RSS and dynamic sitemap endpoints
- `src/pages/` — homepage, article, taxonomy, search, saved, admin and static pages
- `src/components/` — shared navigation, UI and icons
- `src/services/` — data store, Supabase Auth/REST client and remote persistence adapter
- `src/data/` — pillar/topic taxonomy, sample posts and world datasets
- `src/assets/images/` — editorial image assets
- `src/utils/` — formatting, SEO metadata and RSS helpers
- `supabase/` — SQL migrations and seed scripts
- `public/` — static assets and robots policy
- `public/porishor-mark.svg` — icon mark (horizon arc, open book page, sound bars)
- `public/porishor-logo.svg` — full lockup with the name and tagline
- `src/components/logo.ts` — inline mark used by the header and footer, themed with `currentColor`

## Deployment

The project is linked to Vercel through GitHub. Vercel builds the Vite app from the production branch. `vercel.json` rewrites direct client-side routes (such as `/post/example` and `/pillar/example`) to `index.html`, and routes `/sitemap.xml` and `/audio-rss.xml` to their serverless endpoints. The canonical production domain is `https://porishor.vercel.app`.
