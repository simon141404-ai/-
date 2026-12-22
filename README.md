# পরিসর — বাংলা জ্ঞান ও পাঠের প্ল্যাটফর্ম

পরিসর একটি বাংলা জ্ঞান ও প্রবন্ধ প্ল্যাটফর্ম। এতে শিক্ষা, সংবাদ ও বিশ্লেষণ, সমাজ, পরিবেশ, বিজ্ঞান ও প্রযুক্তি, স্বাস্থ্য, অর্থনীতি, ইতিহাস ও সংস্কৃতি-সহ ১২টি জ্ঞানস্তম্ভ এবং ১৪০টি বিষয় রয়েছে।

## Features
- বাংলা editorial homepage, featured writing এবং latest/popular articles
- ১২টি pillar page ও ১৪০টি topic taxonomy
- Search, topic filters, article pages, table of contents and reading progress
- Save-for-later bookmarks and reading lists
- Reader themes, font size, typography and reading preferences
- About, contact, editorial policy, privacy and terms pages
- Development-only admin dashboard/editor preview; production admin authentication requires Supabase Auth integration
- Optional Supabase PostgreSQL schema and seed data with Row Level Security

## Run locally

Prerequisites: Node.js (or Bun).

    cp .env.example .env
    bun install --frozen-lockfile
    bun run dev

The application runs on the Vite development server (port 3000 by default).

## Verify the production build

    bun run lint
    bun run build
    bun run preview

The production output is written to the dist directory.

## Supabase setup

See DEPLOYMENT.md. It explains the required public environment variables, the PostgreSQL migration and seed data, Storage bucket, admin-user provisioning, and deployment steps.

Never expose SUPABASE_SERVICE_ROLE_KEY in a browser bundle or in a variable prefixed with VITE_. The current data store uses browser localStorage and is not yet connected to Supabase. The database migration and seed are prepared, but production persistence, Supabase Auth, Storage and RLS enforcement still need application integration. The local preview admin login works only in the Vite development server; it is deliberately disabled in production builds.

## Project structure

- src/pages/ — homepage, article, taxonomy, search, saved, admin and static pages
- src/components/ — shared navigation, UI and icons
- src/services/ — data store, reader preferences, presence and authentication helpers
- src/data/ — pillars, topics, sample posts and world datasets
- src/assets/images/ — editorial image assets
- src/utils/ — formatting and RSS helpers
- supabase/ — database migration and seed scripts
- public/ — static SEO and metadata files

## Content and production checklist

- Review sample posts and citations before publication.
- Set the production domain in public/robots.txt and public/sitemap.xml.
- Configure Supabase environment variables and run the migration/seed steps before enabling the production CMS.
- Replace local demo authentication with Supabase Auth for production.
- Configure a hosting provider's SPA fallback so direct links such as /post/example load the application entry point.
