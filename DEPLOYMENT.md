# পরিসর (Porishor) — Deployment & Supabase PostgreSQL Setup

## 1. Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase project values:

- `VITE_SUPABASE_URL` — Public Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Public anon key (safe for browser under RLS)
- `VITE_SITE_URL` — Your final production domain (update `public/robots.txt` and `public/sitemap.xml` to match)
- `SUPABASE_SERVICE_ROLE_KEY` — **Server-only secret.** Never prefix with `VITE_` or use inside client `src/*.ts`.

## 2. Database Schema & Seed (12 Pillars & 140 Topics)
1. Open the **SQL Editor** in your Supabase project.
2. Run `/supabase/migrations/001_schema.sql` to create all 8 tables (`admin_users`, `pillars`, `topics`, `media`, `posts`, `post_views`, `contact_messages`, `site_settings`), NFC-normalized Bangla full-text + trigram indexes, the `increment_post_view` RPC, and strict Row Level Security (RLS) policies.
3. Run `/supabase/seed.sql` to insert all **12 pillars** and **140 topics**.
4. Create a public Storage bucket named `editorial-media` for cover images.
5. Create your admin account in **Authentication → Users**, then insert their `user_id` into `public.admin_users`:

```sql
insert into public.admin_users (user_id, email, display_name, role)
values ('<AUTH_USER_UUID>', 'you@example.com', 'সম্পাদক', 'owner');
```

## 3. Build & Run
```bash
npm install
npm run lint
npm run build
```

Deploy the `dist/` directory to any modern static/CDN host with SPA fallback rewriting all unknown paths to `/index.html`.
