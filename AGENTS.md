
## Admin surface (as of #54/#55)

- `src/pages/admin.ts` holds every admin view. `renderOverviewTab()` is the dashboard: KPI cards, `renderTrendChart()` (built from `db.dailyViews`), traffic-source card (honest empty state — no referrer data exists), quick-idea pad in `localStorage` (`porishor_quick_ideas_v1`), editorial checklist, recent posts, most read, newest messages.
- The editor keeps the body as sanitized HTML in a textarea. Live stats use `calculateReadingStats()` (200 wpm). Draft autosave and version history live in `localStorage` under `porishor_editor_draft_<id>` / `porishor_editor_history_<id>`.
- Not built yet: content-type tabs, scheduled/review status, poem type, 70/30 editor sidebar — all need Supabase columns.
- Local admin login only works in dev (`import.meta.env.DEV`) without Supabase env: `admin@porishor.example` / `Porishor#2026`.

## Data honesty rules for this repo

- Never seed views, messages, or reading times. `totalViews` seeds are 0, `dailyViews` starts empty, the inbox starts empty.
- Reading time is always derived from `body_html` at map time, never read from the stored column.
- View labels use Bangla digits via `formatViewCount()` → "০ পাঠ", "৫.৪ হাজার পাঠ".
- Footer: brand left (`#1E6B47`, `#58B892` in dark), three right-aligned rows, `border-gray-200` divider, `© <year> পরিসর`.

## Article page layout and the listen card

- `src/pages/article.ts` renders a three-column canvas from `lg`: `lg:grid-cols-[200px_minmax(0,1fr)_240px]`, widening at `xl` to `[260px_minmax(0,1fr)_320px]`. Left rail = progress + live readers + TOC. Right rail = audio card + the four round actions, sticky at `top-24`. Mobile order is left rail → audio card → article.
- `src/services/audioReader.ts` is the only TTS engine. `ensureAudioVoices()` waits for `voiceschanged`; voice order is saved choice → `bn-BD` → `bn-IN` → any `bn` → first available voice, with a Bangla-missing notice surfaced through `AudioReadingProgress.notice`.
- Progress comes from `onboundary` plus a 250 ms ticker that estimates position at `AUDIO_CHARS_PER_SECOND × rate`; a 9 s pause/resume keepalive stops Chrome from hanging on long reads.

## Newsletter (as of #57)

- The card above the footer (`renderFooter()` in `src/components/shell.ts`) posts to `/api/newsletter/subscribe`. Any provider is accepted; the route stores with the service role, reactivates an unsubscribed address, and answers `409 already-subscribed` for a live duplicate.
- Unsubscribe links are HMAC-signed (`NEWSLETTER_SECRET`, falling back to the service role key) — no token column is needed, so links keep working across migrations. `GET /api/newsletter/unsubscribe?e=…&t=…` renders a branded page, never JSON.
- Mail goes out through Resend → Brevo → SMTP, first configured wins (`api/_lib/email.ts`). With no credentials the API still stores the subscriber, logs the exact missing variables, and returns `welcomeEmail: "skipped"` — never a silent success.
- `POST /api/newsletter/digest` mails a new post to every active subscriber. It needs an admin session or `x-admin-token: $NEWSLETTER_ADMIN_TOKEN`. `GET /api/newsletter/status` reports which provider and whether the table answers.
- Local `vite dev` has no serverless runtime; the client falls back to `localStorage` and says so in the status line.

## Readers, profile and comments (as of #57)

- `/profile` (`src/pages/profile.ts`) has three tabs: profile details (name, avatar URL), reading preferences (writes the same `readerPrefs` as the Aa popover), and own comments.
- Comments live in `public.post_comments` (migration `20261224000000_reader_comments_and_profile_prefs.sql`). Reads and writes go through `/api/comments*` with the service role, so RLS can keep the table closed to anonymous clients.
- `COMMENTS_REQUIRE_APPROVAL=1` makes new comments `pending`; otherwise they publish immediately. `PATCH /api/comments` with `{ id, status }` is admin-only, and `GET /api/comments?mine=1` lists the reader's own rows.
- Hobby plan allows 12 serverless functions per deployment, so comment and moderation handlers share `api/comments/index.ts`. Check the count before adding a route.
- Reader accounts have two entry points: `POST /api/reader-auth` (email + password, confirmed server-side with the service role key, no mail needed) and the Supabase email one-time code. Password sign-up is the fallback that works while no mail provider is configured; the address is not email-verified, so revisit it once SMTP/Resend is on.
- Vercel transpiles each `api/**` file on its own and runs it as ESM: relative imports need the `.js` specifier (`../_lib/email.js`) or they fail with `ERR_MODULE_NOT_FOUND`.
- Until the migration runs, `GET /api/comments` answers `ready:false` and the article shows "মন্তব্য সিস্টেম এখনো চালু হয়নি" instead of an error.
- The reader settings popover is a 360px card: light swatches in one row of 6, dark in one row of 7, green `#1B5E43` active ring, size 85–140%.

## Article cover, live preview and mobile reading (as of #58)

- `posts` gained `cover_layout` (`full` | `column`) and `cover_credit` in migration `20261224120000_post_cover_layout_and_credit.sql`. `saveRemotePost()` retries without those two keys when PostgREST answers `PGRST204`, so a database that has not run the migration still saves articles; only the layout choice is lost.
- `renderCoverFigure(post, variant)` in `src/pages/article.ts` draws both layouts: `full` sits above the three-column grid, `column` renders inside `#article-body-container` above the body. The plate is borderless, `border-radius: 12px`, `aspect-ratio: 21/9` capped at `450px` on desktop and `16/10` / `320px` below `1023px`.
- Caption markup is `.article-cover-caption` (13.5px, `#52525b`, `margin-top: 10px`) with an optional right-aligned `.article-cover-credit` rendered as `ছবি: …`.
- The lightbox lives in the shell (`#article-lightbox`, `initArticleLightbox()`), so one delegated click handler serves the cover button (`[data-zoom-src]`) and every `.article-prose img`; Escape, backdrop and the close button all dismiss it.
- CMS editor preview is always on (`#ed-live-preview`) and re-renders from `renderStats()`, which runs on `input`, on `paste` and after every toolbar action. `insertAtCursor()` dispatches a synthetic `input` event, so toolbar output reaches the preview and the autosave timer.
- The sanitizer allowlist now carries `h1`, `mark`, `sup`, `span`, `div` and `class`, which the toolbar's H1 / হাইলাইট / টীকা / কলআউট buttons emit.
- Mobile article flow: the left and right rails are `hidden lg:block`; the TOC becomes the `<details class="mobile-toc">` accordion above the body, and the audio card becomes `#article-audio-mini`, a sticky bar that mirrors the same TTS controller and pushes `#article-mobile-dock` up while visible.

## Workflow status, tags, authors and comment moderation (as of #59)

- `PostStatus` is now `draft | pending | scheduled | published`. `posts.status` has a CHECK constraint; migration `20261226090000_authors_tags_and_pending_status.sql` adds `pending`, `scheduled_at` and `tags text[]`. `saveRemotePost()` retries with `pending → draft` when PostgREST rejects the status, so a database without the migration still saves articles.
- `isPostPublic(post)` in `src/services/dataStore.ts` is the single gate for public reads: `published` is always visible, `scheduled` becomes visible once `scheduledAt` has passed, `draft` and `pending` never are. Use it instead of comparing `status === 'published'` in new pages.
- The editor stores the schedule in `scheduledAt` (ISO, UTC) but the `<input type="datetime-local">` shows Asia/Dhaka; convert with `toDhakaInputValue` / `fromDhakaInputValue` from `src/utils/format.ts`. The schedule row (`#ed-schedule-row`) only shows for `scheduled`.
- Tags are a comma-separated `#ed-tags` field, stored as `string[]`, and rendered under the article body as `.article-tags` chips linking to `/search?q=<tag>`.
- `authors` is a new table (`Author` in `src/types.ts`) with role `admin | editor | writer`. The admin tab `authors` lists, creates, edits and deletes profiles; `seedAuthorsFromPosts()` seeds it from existing `posts.authorName` on first load, and older saved databases get the empty array through a migration.
- Editor autosave writes to `localStorage` (`porishor_editor_draft_<id>`) 900 ms after typing and shows the time of the last save. `restoreDraft()` puts the draft back only when it is newer than the saved post, so a stale draft never overwrites the database.
- Audio upload (`uploadPodcastAudio`) uses XMLHttpRequest, not `fetch`, because it reports real progress to `#ed-audio-progress-bar`.
- Header icon buttons are 36 px on desktop and 44 px below 768 px so the phone header keeps a usable touch target without overflowing at 375 px.

## Reader authentication (as of #60)

- Google OAuth is gone: `src/services/googleReaderAuth.ts` was deleted, along with the "Google দিয়ে চালিয়ে যান" button and the boot-time callback handlers. `index.ts` still clears `porishor_google_reader_session_v1` and `porishor_google_provider_v1` so a leftover token cannot linger.
- The header popover (`#nav-auth-popover` in `src/components/shell.ts`) is the only sign-in surface. It has two tabs, `ইমেইল কোড` (default) and `পাসওয়ার্ড`; `authMode`, `authPasswordSignup` and `authNotice` are module-level state that survives popover re-renders.
- Every failure goes through `AuthError` (`src/services/supabaseClient.ts`) with a `code`, so the UI can react: `mail-unavailable` and `rate-limit` add a "পাসওয়ার্ড দিয়ে প্রবেশ করুন →" button inside the notice.
- Email OTP: `sendReaderEmailOtp` → `POST /auth/v1/otp`, `verifyReaderEmailOtp` → `POST /auth/v1/verify` with `type: 'email'`. The 6-digit input strips non-digits, auto-submits at 6 characters, and the resend button counts down `OTP_RESEND_SECONDS` (60).
- Password path: `signInReaderWithPassword` / `signUpReaderWithPassword` call `/api/reader-auth` (service role, confirms the address without mail). When that route is missing or unconfigured (404/405/503, e.g. `vite dev`), they fall back to GoTrue directly: `/auth/v1/token?grant_type=password` and `/auth/v1/signup`. A direct signup without a session means a confirmation mail was sent, reported as `confirm-email`.
- After any successful sign-in `completeReaderSignIn()` writes `porishor_reader_auth_v1` and `porishor_supabase_session_v1`, updates the header, shows a toast and dispatches `porishor:auth-changed` on `document`. `index.ts` re-renders `/profile` and `/saved` on that event; `src/pages/article.ts` updates the comment composer in place (its listener is removed by `disposeArticleListeners()`).
- `ensureReaderProfile()` upserts `reader_profiles` after sign-in so comments show a display name; it is best effort and never blocks the session.
- Below 480px `#nav-auth-popover` switches to `position: fixed` with 12px viewport insets (see `src/index.css`) — anchored to the right-hand header button it used to hang 16px off the left edge.
- Email codes still need a working SMTP provider in Supabase; the built-in mailer allows only a few messages per hour, which surfaces as `rate-limit` in Bangla.
- A dead refresh token now signs the reader out locally: `comments.ts` calls `clearExpiredSession()` (drops `porishor_reader_auth_v1`, fires `porishor:auth-changed`) on a failed refresh and on any 401 from `/api/comments` or `/api/profile`, so the header never claims a session that no longer exists.

## Single-owner CMS (as of #61)

- `OWNER_ADMIN_EMAIL` in `src/services/authService.ts` (`simon141.404@gmail.com`) is the only account that may open `/admin`. `loginAdmin` refuses every other address before it reaches Supabase, `getAdminSession()` and `restoreAdminSession()` drop the admin badge for anyone else, and `getAdminProfile()` still requires an active `admin_users` row.
- `/admin/login` prefills the owner address, focuses the password box and clears it after a rejected attempt; a successful login calls `initializeRemoteData()` and lands on the dashboard in one step.
- `attachOwnerAdminProfile(session)` adds the admin badge when the owner signs in from the reader popover, so `completeReaderSignIn()` reloads the CMS data and navigates to `/admin` without a second login.
- The database already gates every CMS write through `private.is_admin()`; `20261227090000_owner_only_cms.sql` narrows that function to the owner email and deactivates any other admin row (run it in the SQL Editor).
- Only one `admin_users` row exists in the live project, so a reader account can sign in but never sees CMS data or the dashboard.

## Editable site chrome (as of #62)

- `src/services/siteChrome.ts` resolves header nav, footer links, copyright, hero CTA and the announcement bar from `site_settings.general` (the whole settings object is one `jsonb` value, so new keys need no migration). Missing keys fall back to the built-in defaults.
- Admin tab `সাইট ও নেভিগেশন` (`renderSiteTab`) edits all of it: add/remove/reorder nav links (label, href, "hide on tablet"), toggle the world/pillars dropdowns, footer links, `{year}`/`{site}` copyright template, hero CTA text+href, and a dismissible announcement bar. `site-reset` clears the keys back to defaults.
- The desktop nav, the mobile drawer and the footer all render from the same lists, so one save updates every page. This is a SPA reading Supabase directly — no rebuild, no revalidation, no redeploy.
- The site is Vite + TypeScript + Supabase, not Next.js: Payload/Sanity/Strapi and `revalidateTag` advice does not apply here.

## Full site editor + pages CMS (as of #63)

- `site_settings.general` now also stores `headerChrome` toggles, `heroBanner`/`heroChrome`, `homeSections`, `footerColumns`, `socialLinks`, `announcement`, `seoKeywords`, `ogImageUrl` and `customPages`. Every getter lives in `src/services/siteChrome.ts`; nothing here needs a migration because the whole object is one `jsonb` column.
- The admin tab `সাইট ও নেভিগেশন` edits brand logo + toggles, nav links with submenus and new-tab targets, hero headline/subtitle/background (none | image | gradient | solid) and two CTAs, homepage section visibility + order + headings, footer about/social/contact/link columns, the announcement bar and SEO defaults. `site-reset` restores both the chrome and the copy (`INITIAL_SETTINGS`).
- Homepage sections are declared in `src/pages/home.ts` as `HomeSectionId`; each `<section>` gets `style.order` from the saved list, so reordering is pure CSS. Unknown ids are ignored and missing ones fall back to the default order.
- Image pickers (`bindImagePicker`) update the preview node in place. Do not call `rerender()` there: it would throw away every unsaved field in the form.
- Pages live in `settings.customPages` and render at `/p/<slug>` through `renderCustomPage()` (body passed through `sanitizeArticleHtml`). Slugs keep Bengali text, so the sanitiser must allow `\p{M}` — vowel signs and hasants are combining marks, not letters.
- `updateDocumentMeta` accepts optional `keywords` and `image`; only the home page and custom pages pass them today.

## Brand badge, profile menu and footer (as of #64)

- The header, mobile drawer and footer brand use `renderBrandMark()` (`src/components/logo.ts`): the same horizon-arc + open-book + sound-bars drawing as the loading animation, with `viewBox="20 16 82 82"` cropped to the artwork and strokes multiplied by 1.25 so it reads at 28px. Ink is `currentColor` (light in dark mode), accents are `var(--accent)`. Sizes come from `.porishor-brand-mark--sm|md|lg` in `src/index.css` (header 30, drawer 28, footer 40); a CMS `logoUrl` still wins. The owner wants this one logo everywhere — do not swap it for a letter badge or a solid tile.
- `#nav-auth-popover` is a white card (`.auth-card` in `src/index.css`, unlayered so it beats `liquid-popover`'s glass). Signed in, it is a vertical menu: name/email header, প্রোফাইল সেটিংস, সংরক্ষিত লেখা, আমার মন্তব্য, পড়ার ইতিহাস, then অ্যাডমিন ড্যাশবোর্ড (owner only), then a red সাইন আউট under a top border. Rows come from `renderProfileMenuRow()`.
- The admin row is gated by `isOwnerAdminEmail(reader.email)` and links to `/admin` when `isAdminAuthenticated()` is true, otherwise to `/admin/login` so a half-attached owner session cannot dead-end on the home page.
- `/admin`, `/admin/dashboard` and any `/admin/*` path render the dashboard only for an authenticated owner; everyone else is sent to `/` (`src/index.ts`). `/admin/login` stays reachable — it is the entry point, and it already prefills `OWNER_ADMIN_EMAIL`. `api/_lib/supabaseAdmin.ts` now also requires that exact address, so an `admin_users` row alone no longer grants API access.
- `/profile?tab=history` lists `getReadingHistory()` resolved against the live posts, with an "ইতিহাস মুছুন" button that calls `clearReadingHistory()`.
- The reader settings card (`.reader-drawer`) sits at `right: 1.5rem` / `right: 3rem` from 768px and is capped at `75vh` with its own scroll, so the reset button stays reachable on short screens.
- Footer: top row has the brand badge + name on the left and three right-aligned rows on the right (legal links, Facebook/YouTube as plain text, Articles/Audio RSS with icons), then a `border-gray-200` divider and `© ২০২৬ পরিসর` bottom-left under it, on white with `pt-10`/`pb-10`. `footerAbout`, `footerPhone` and `footerAddress` are no longer rendered or edited (stored values are left untouched), `renderSocialLink()` emits text instead of icon circles, `getFooterCopyright()` drops a legacy `— সর্বস্বত্ব সংরক্ষিত।` tail, and `getFooterLinks()` upgrades a saved `শর্তাবলি` label to `শর্তাবলী`. `.footer-inner` keeps `md:pr-20` so overlays cannot cover the rows.
- Admin sidebar groups: প্রধান / প্রকাশনা ওয়ার্কফ্লো / বিভাগ ও লাইব্রেরি / পর্যবেক্ষণ ও সেটিংস, with right-aligned Bangla counters. Workflow rows carry `data-art-preset` and open the articles tab with that status filter; the active row is `#1B4332`.

## Admin dashboard modules (as of #65)

- The sidebar now lists 23 modules in four groups: প্রধান (ওভারভিউ, নতুন কনটেন্ট, সব কনটেন্ট), প্রকাশনা ওয়ার্কফ্লো (প্রকাশিত, খসড়া, শিডিউল্ড, পর্যালোচনা, আর্কাইভ, ট্রাশ), বিভাগ ও লাইব্রেরি (মিডিয়া, বাল্ক ইম্পোর্ট, ক্যাটাগরি, ট্যাগ, লেখক, সিরিজ ও অডিও, কবিতা ও মুক্তা, পাতা) and পর্যবেক্ষণ ও সেটিংস (ক্যালেন্ডার, অ্যানালিটিক্স, মন্তব্য, বার্তা, সাইট ও নেভিগেশন, CMS সেটিংস). Every counter is computed from `getDb()` on render — there are no hard-coded numbers.
- Below `lg` the sidebar becomes a drawer: `#admin-nav-toggle` opens `#admin-nav` as a `fixed` panel with `#admin-nav-overlay`; picking an item sets `adminNavOpen = false`. Use `h-[100dvh]`, not `inset-y-0` — an ancestor transform makes `inset-y-0` size the panel to its content instead of the viewport.
- Trash is soft delete. `post.trashedAt` is set and the id is mirrored into `settings.trashedPostIds`, so a post leaves every list and can be restored. `archived` is a real `PostStatus`; archive and trash both appear as article-list presets (`data-art-preset="archive" | "trash"`).
- `src/services/dataStore.ts` owns the workflow helpers: `archivePost`, `unarchivePost`, `trashPost`, `restorePost`, `getTrashedPostIds` (permanent delete reuses `deletePost`), plus series (`addSeries`/`updateSeries`/`deleteSeries`) and poems (`addPoem`/`updatePoem`/`deletePoem`) CRUD and `addPillar`/`deletePillar`/`addTopic`/`deleteTopic`. Series and poems live in `settings.series` / `settings.poems`, so no migration is needed; deletes of pillars/topics refuse while posts still point at them and cascade to `deleteRemotePillar`/`deleteRemoteTopic`.
- Bulk import (`renderImportsTab`) accepts CSV or JSON, previews every row with Bengali validation messages, and only writes the valid ones. Category names resolve through `resolvePillar()`: slug, exact name, prefix, then substring — users type `সংস্কৃতি`, not the full `সংস্কৃতি, ইতিহাস ও ঐতিহ্য`.
- The overview keeps the derived "সম্পাদকীয় কাজ" status list and adds `আমার চেকলিস্ট`, a localStorage-backed task list (`porishor_editorial_checklist_v1`) with add, tick and delete. `দ্রুত আইডিয়া` stays in its own key; both survive reloads but never reach Supabase.
- `renderRoute()` is wrapped in `renderRouteInner()` with a try/catch that paints a Bengali retry card, `unhandledrejection` shows an error toast, and boot paints `renderAppSkeleton()` before `restoreAdminSession()`/`initializeRemoteData()` so the first frame is never blank.
- Local preview auth: on a dev server without Supabase env vars, `isLocalPreviewAuth()` lets the login form accept `admin@porishor.example` / `Porishor#2026`. Production still only accepts `OWNER_ADMIN_EMAIL`. To test the CMS locally, start Vite with `VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite --port 5299 --bypass-lock`.
