# Porishor competitive audit — 22 December 2026

## Scope and evidence

This review compares the publicly discoverable pages and indexed content of:
- Porishor: https://porishor.vercel.app/
- হয়তোবা: https://hoytoba.com/
- চিন্তাপরাধ: https://chintaporadh.com/

Evidence used: live public search-indexed page content for both comparison sites; Porishor production deployment metadata; and the current `main` source for its homepage, header/footer, article renderer, sitemap, robots policy, route shell and data model. This is a product/content and source audit, not a full visual browser test or a Lighthouse/WCAG certification. Items marked “verify” still require authenticated or device-level testing.

## Executive judgement

Porishor already has a broader information architecture than a basic blog: 12 knowledge pillars, 140 topics, a lead-story homepage, featured and popular writing, writer directory, collections, archives, search, reader preferences, bookmarks, reading progress, audio listening, RSS, newsletter, editorial/legal pages and a Supabase-backed admin CMS.

The main gap is not the number of sections. It is editorial depth and proof that every feature works end-to-end with real content and real readers. Hoytoba makes collections/audio series and its reader app experience visible. Chintaporadh demonstrates strong subject-led archives and a clear writer identity. Porishor should retain its own broad knowledge-platform positioning while making its best content, authors, series and listening experience easier to discover.

## Section-by-section comparison

| Area | Hoytoba | Chintaporadh | Porishor source review | Judgement / action |
|---|---|---|---|---|
| Header and navigation | Main navigation exposes home, media, wall, history, series, parenting and poetry. | Topic-led navigation and clear editorial categories. | Sticky glass header with logo, world/country and pillar dropdowns, listen, archives, writers, collections, saved, contact and search; responsive drawer is implemented. | Keep the richer taxonomy, but test drawer at real 360–430px widths, keyboard focus, Escape, outside click and scroll locking. Ensure all high-value links remain reachable on tablet widths. |
| Hero / first screen | Lead article is immediately visible with category, title, author and date. | Lead story and editorial topic are prominent. | Two-column editorial hero with configurable headline/subtitle, CTA, lead story, bookmark and featured trio. | Strong foundation. Add a short editorial promise and ensure empty/no-featured state still has a clear “start reading” CTA. |
| Homepage content | Latest writing, collections, category-specific lists and writer discovery. | Latest writing, strong subject archives and author-led content. | Lead + secondary featured, world strip, pillars/topics, popular writing and writer discovery modules. | Keep homepage shorter and editorially curated; prioritize latest, series/collections, writers and listening instead of showing too many taxonomic modules before content. |
| Article detail | Read-time and author/date metadata; audio series tie-ins. | Long-form writing, clear category and author identity. | Breadcrumbs, title/summary, author/date/updated date, reading time/word count, live reader badge, bookmark, TOC, reading progress, reader controls, audio/TTS and related posts. | Feature-rich. Verify actual audio upload/playback, share previews, structured data, image alt/captions and narrow-screen reading comfort. |
| Categories / archives | Distinct series, media categories and topic groupings. | Strong subject archives (e.g. contemporary issues, civilization/conflict, debates). | 12 pillars, 140 topics, archive by date and taxonomy pages. | Taxonomy breadth is an advantage, but add curated “series” landing pages and ensure empty topics do not clutter discovery. |
| Writers | Writer index and writer-specific output are visible. | Strong individual author presence; indexed writer page shows a substantial body of work. | Writer directory, monogram, counts, author archive and pagination. | Add author biographies, portrait, expertise/beat, social/profile links, editorial review status and “start here” selections. |
| Collections / series | Strong visible module: 32 collections, with episode counts and durations; examples include audio series. | Subject-led multi-part writing collections are discoverable through category archives. | Curated reading lists/collections route exists. | Add collection cover, editor’s note, ordered episodes, completion progress, total reading/listening time, and “continue series” action. |
| Audio | Audio series are a visible part of the experience. Official app listing advertises audiobooks/offline reading. | Audio is less prominent in indexed homepage content. | Listen page, article audio metadata, browser speech fallback and RSS endpoint. | Make audio a first-class library: series, queue, speed, resume position, downloadable episodes where licensing permits, and verified admin upload/player. |
| Reader accounts / retention | App listing mentions offline reading, bookmark folders and notifications/reminders. | No equivalent feature was verified in the indexed page snapshot. | Email OTP and Google reader sign-in code paths, local bookmarks and reading preferences. | Add bookmark folders, cloud sync across devices, reading history and opt-in new-article/series notifications. Public email OTP requires a production SMTP provider; verify delivery before launch. |
| Search and discovery | Category/series-led discovery. | Topic archives and author pages. | Search route, topic filters, popular and related posts. | Add sorting/filtering by author, pillar, date, read time and audio; improve zero-results suggestions and related-series recommendations. |
| Footer | Public page crawl does not provide enough evidence for a complete link-by-link comparison. | Same limitation. | Four-column footer with identity/disclaimer, newsletter, categories, policies, reader settings, RSS, social buttons and back-to-top. | Strong information coverage. Verify every social destination is configured; remove or hide placeholder actions and test newsletter confirmation/error states. |
| SEO / indexability | Public indexed pages expose article/category/author content. | Public indexed pages expose article/category/author content. | robots.txt and canonical root metadata exist; current static sitemap contains core routes and pillar routes but omits dynamic published article URLs. | A concrete gap: generate sitemap URLs from published Supabase posts. This change is included in this branch. Also verify per-route canonical/OG tags, article image metadata and Google Search Console coverage. |
| Accessibility / performance | Not independently measured in this review. | Not independently measured in this review. | Source includes semantic landmarks, labels, reduced-motion styling in prior work, and responsive utility classes. No current Lighthouse/WCAG run is available. | Run automated Lighthouse on mobile/desktop; keyboard-only and screen-reader pass; color contrast; reduced motion; image sizing/lazy-loading; JS bundle splitting. |
| Trust / editorial governance | Strong series/author presentation. | Clear author-led editorial voice and topic specialization. | About, contact, editorial policy, contribution, privacy and terms routes exist; admin CMS and newsletter persistence are present. | Add named editorial team/reviewer profiles, sources/corrections policy, article update notes, author verification and visible contact response expectations. |

## Confirmed strengths in Porishor

- Broad and navigable editorial taxonomy: 12 pillars and 140 topics.
- Strong reading experience: typography preferences, themes, font-size/line-height controls, TOC, reading progress and bookmarks.
- Multi-format publishing foundation: article audio metadata, listen library and RSS.
- CMS foundation with Supabase persistence and RLS.
- Writer directory, collections, archive, search and legal/editorial pages.
- Responsive header/footer implementation and icon system.

## Prioritized improvement backlog

### P0 — launch quality and correctness
1. Dynamic XML sitemap for all published article URLs (API and rewrite are implemented; live check found the previous static public/sitemap.xml asset shadowed the rewrite, so a follow-up change removes that asset; verify after the next deployment).
2. Test admin audio upload, storage permissions, metadata persistence, player playback and RSS enclosure with a real test episode.
3. Configure a production SMTP provider and test OTP delivery to non-admin addresses; do not advertise reader email sign-in as available until this passes.
4. Enable Supabase leaked-password protection and review Auth redirect/OTP rate limits.
5. Test mobile drawer and all public routes at small phone, large phone, tablet and desktop breakpoints.
6. Check footer social links and remove placeholder destinations/actions.

### P1 — competitive reader experience
1. Collection/series detail pages with ordered episodes, editorial intro, progress and total duration.
2. Audio queue, mini-player persistence, resume position, speed control and “listen next”.
3. Bookmark folders and signed-in cloud sync across devices.
4. Author profile pages with bio, portrait, expertise, selected articles and contact/social links.
5. Search filters for author, pillar, date, reading time and audio-only.
6. “Continue reading/listening”, recently viewed and personalized recommendations (opt-in, privacy-conscious).
7. Article share actions, copy-link feedback, print-friendly layout and source/correction notes.

### P2 — platform growth
1. Installable PWA with offline saved articles and optional offline audio only where storage/licensing allow.
2. Opt-in push/email notifications for new articles and series episodes.
3. Reader comments or moderated responses only after moderation/reporting controls exist.
4. Editorial workflow: draft review, scheduled publishing, revisions, contributor roles and change history.
5. Analytics dashboard for article reads, completion, audio plays, search terms and newsletter conversion without exposing reader identities.
6. Multilingual metadata and social cards; organization/person schema for writers and publisher.
7. Optional native app only after the PWA and audio experience prove demand.

## Recommended design direction

Do not clone either competitor. Preserve Porishor’s forest/sage identity, Bengali editorial typography and glass navigation. Borrow the product lessons, not the visual identity:
- Hoytoba lesson: make curated collections and audio series a central discovery path.
- Chintaporadh lesson: make topic archives and author expertise feel authoritative and deep.
- Porishor opportunity: connect the two with a structured knowledge map, reading paths, writer profiles and a persistent audio/reading queue.

## Verification status and blockers

- Production deployment metadata currently reports READY for commit `57418a7807cf567476d76d3f3b094965513e020e`.
- Source inspection confirms the homepage, header/footer, article renderer, writer pages, RSS and static sitemap described above.
- This audit did not complete a visual cross-browser inspection, real mobile-device interaction test, admin audio upload, reader OTP delivery test, Lighthouse run or WCAG audit.
- A live production check initially returned the old static 23-URL sitemap and no article URLs. The static asset was then removed in a follow-up fix so the dynamic API rewrite can take effect; verify the new deployment before considering this complete.
- Supabase SMTP and leaked-password protection require configuration/verification in the Supabase project; code deployment alone cannot complete those provider-side tasks.
