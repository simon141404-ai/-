# Porishor competitive audit — 22 December 2026

## Scope and evidence

This review compares the publicly discoverable pages and indexed content of:
- Porishor: https://porishor.vercel.app/
- হয়তোবা: https://hoytoba.com/
- চিন্তাপরাধ: https://chintaporadh.com/

Evidence used: direct public browser inspection of all three homepages and representative routes on 22 December 2026; Porishor production deployment metadata; current source for the homepage, header/footer, article renderer, sitemap, route shell and data model; live sitemap check; and unauthenticated /admin route check. The browser runner could not resize the viewport, so real phone-width layout and drawer interaction remain unverified. No Lighthouse/WCAG certification or authenticated audio-upload test is claimed.

## Executive judgement

Porishor already has a broader information architecture than a basic blog: 12 knowledge pillars, 140 topics, a lead-story homepage, featured and popular writing, writer directory, collections, archives, search, reader preferences, bookmarks, reading progress, audio listening, RSS, newsletter, editorial/legal pages and a Supabase-backed admin CMS.

The main gap is not the number of sections. It is editorial depth and proof that every feature works end-to-end with real content and real readers. Hoytoba makes collections/audio series and its reader app experience visible. Chintaporadh demonstrates strong subject-led archives and a clear writer identity. Porishor should retain its own broad knowledge-platform positioning while making its best content, authors, series and listening experience easier to discover.

## Section-by-section comparison

| Area | Hoytoba | Chintaporadh | Porishor source review | Judgement / action |
|---|---|---|---|---|
| Header and navigation | Brand, Sections dropdown, 11 primary links, search, reader Aa controls and sign-in. No separate hamburger was identified in inspection. | Brand, 8 topic-led primary links, Lists dropdown, search, Aa controls and sign-in; active category underline. | Sticky glass header, search, reader controls, auth, world/country and pillar dropdowns, listen, archives, writers, collections, saved and contact; mobile drawer includes all major destinations. | Keep the richer taxonomy. A follow-up source fix now traps Tab focus in the mobile drawer and restores focus on Escape. Actual phone-width rendering still needs device testing. The drawer’s “সম্পাদক প্যানেল” link to /admin is intentional; unauthenticated /admin redirects to /admin/login and exposes no dashboard data. |
| Hero / first screen | Lead article is immediately visible with category, title, author and date. | Lead story and editorial topic are prominent. | Two-column editorial hero with configurable headline/subtitle, CTA, lead story, bookmark and featured trio. | Strong foundation. Add a short editorial promise and ensure empty/no-featured state still has a clear “start reading” CTA. |
| Homepage content | Hero, latest writing, collections/audio albums, history, poetry, hidden pearls, posters, parenting, Ramadan, series, other categories, writers and newsletter. | Hero, latest writing, three deep topic shelves (46/71/101 pieces observed), writers and newsletter. | Lead + secondary featured, world strip, pillars/topics, popular writing, reading lists, writers and newsletter/footer. | Porishor has wider taxonomy; borrow Hoytoba’s visible collections shelf and Chintaporadh’s focused topic shelves. Curate the first screen and reduce repetitive taxonomy blocks. |
| Article detail | Category, author/date, read time, views, save/share/print, progress, previous/next and related posts; no standard article audio player observed. | Category, author/date, read time, views, source link, share/print/save, progress, previous/next, more-from-author and related reads; no audio/comments observed. | Breadcrumbs, title/summary, author/date/updated date, reading time/word count, live reader badge, bookmark, TOC, reading progress, reader controls, audio/TTS and related posts. | Porishor already has richer reading controls. Add source/correction metadata and richer author bio; keep its audio capability distinct from competitors. Verify upload/playback with a real episode. |
| Categories / archives | Distinct series, media categories and topic groupings. | Strong subject archives (e.g. contemporary issues, civilization/conflict, debates). | 12 pillars, 140 topics, archive by date and taxonomy pages. | Taxonomy breadth is an advantage, but add curated “series” landing pages and ensure empty topics do not clutter discovery. |
| Writers | Writer index and writer-specific output are visible. | Strong individual author presence; indexed writer page shows a substantial body of work. | Writer directory, monogram, counts, author archive and pagination. | Add author biographies, portrait, expertise/beat, social/profile links, editorial review status and “start here” selections. |
| Collections / series | Audio albums show covers, episode counts, total duration, track lists, persistent player, playback speed and sleep timer. | Thematic article groupings are available through /links; categories and pagination provide depth. | Curated reading lists/collections route exists, but collection detail/sequence experience is less prominent. | Add cover art, editor’s note, ordered items, completion progress, total reading/listening time, queue, sleep timer and “continue series”. |
| Audio | Audio series are a visible part of the experience. Official app listing advertises audiobooks/offline reading. | Audio is less prominent in indexed homepage content. | Listen page, article audio metadata, browser speech fallback and RSS endpoint. | Make audio a first-class library: series, queue, speed, resume position, downloadable episodes where licensing permits, and verified admin upload/player. |
| Reader accounts / retention | App listing mentions offline reading, bookmark folders and notifications/reminders. | No equivalent feature was verified in the indexed page snapshot. | Email OTP and Google reader sign-in code paths, local bookmarks and reading preferences. | Add bookmark folders, cloud sync across devices, reading history and opt-in new-article/series notifications. Public email OTP requires a production SMTP provider; verify delivery before launch. |
| Search and discovery | Category/series-led discovery. | Topic archives and author pages. | Search route, topic filters, popular and related posts. | Add sorting/filtering by author, pillar, date, read time and audio; improve zero-results suggestions and related-series recommendations. |
| Footer | Public page crawl does not provide enough evidence for a complete link-by-link comparison. | Same limitation. | Four-column footer with identity/disclaimer, newsletter, categories, policies, reader settings, RSS, social buttons and back-to-top. | Strong information coverage. Verify every social destination is configured; remove or hide placeholder actions and test newsletter confirmation/error states. |
| SEO / indexability | Article/category/author routes and separate article/audio RSS feeds are linked from the public site. | Category/author/article pages and a full-content RSS/Atom feed are publicly discoverable. | Dynamic sitemap is live-verified at 37 valid URLs (13 static, 12 pillars, 12 published posts); RSS endpoint exists. | Sitemap gap is fixed. Next verify per-route canonical/OG tags, article schema/image metadata, robots policy and Search Console coverage. |
| Accessibility / performance | Not independently measured in this review. | Not independently measured in this review. | Source includes semantic landmarks, labels, reduced-motion styling in prior work, and responsive utility classes. No current Lighthouse/WCAG run is available. | Run automated Lighthouse on mobile/desktop; keyboard-only and screen-reader pass; color contrast; reduced motion; image sizing/lazy-loading; JS bundle splitting. |
| Trust / editorial governance | Strong series/author presentation. | Clear author-led editorial voice and topic specialization. | About, contact, editorial policy, contribution, privacy and terms routes exist; admin CMS and newsletter persistence are present. | Add named editorial team/reviewer profiles, sources/corrections policy, article update notes, author verification and visible contact response expectations. |

## Direct browser inspection findings (22 December 2026)

### Hoytoba
- Header: brand, Sections dropdown, topic/format navigation (media, posters, history, hidden pearls, Ramadan, series, parenting, poetry, lists, contact), search, Aa reader controls and sign-in.
- Homepage: featured story, latest writing, collections/audio albums, multiple editorial shelves, posters, writers and newsletter.
- Article cards expose category, title, author, date/read time and views. Album cards expose episode count and duration.
- Album pages expose a persistent player, track list, playback speed and sleep timer. Standard article page inspected did not expose an audio player.
- Footer includes contact, terms, privacy, Facebook, article RSS and audio RSS.
- No broken links were observed in the pages checked. A dedicated mobile hamburger was not identified by the browser inspection.

### Chintaporadh
- Header: home plus Islam, Ummah, ideologies, civilization/conflict, contemporary, miscellaneous and published links; Lists dropdown; search, Aa controls and sign-in.
- Homepage: featured story, latest writing, three deep subject shelves, writers and newsletter.
- Text-led article cards expose category, title, excerpt, author, date, reading time and views.
- Article pages expose source link, progress, share/print/save, previous/next, more-from-author and related reads. No audio player or comments were observed.
- Category directory exposes article counts and sorting/pagination; writer directory and thematic /links collections are present. RSS feed is publicly linked.
- No broken links were observed in the pages checked.

### Porishor production
- Browser visited homepage, /archives, /listen, /writers, /collections and a published article. All loaded; the inspection found the header, hero, homepage shelves, article toolbar, reading progress, audio controls and footer/newsletter.
- The article toolbar exposed save, copy link, share and print; audio page exposed play/pause/stop, voice and rate controls.
- The mobile drawer exists in source and includes all core destinations. The footer link “সম্পাদক প্যানেল” to /admin is intentional, not a broken navigation target.
- Unauthenticated /admin redirects to /admin/login; no protected dashboard content was exposed.
- The browser automation could not resize the viewport. Thus phone-width visual inspection, real touch behavior and device-level layout remain open.

## Confirmed strengths in Porishor

- Broad and navigable editorial taxonomy: 12 pillars and 140 topics.
- Strong reading experience: typography preferences, themes, font-size/line-height controls, TOC, reading progress and bookmarks.
- Multi-format publishing foundation: article audio metadata, listen library and RSS.
- CMS foundation with Supabase persistence and RLS.
- Writer directory, collections, archive, search and legal/editorial pages.
- Responsive header/footer implementation and icon system.

## Prioritized improvement backlog

### P0 — launch quality and correctness
1. Dynamic XML sitemap for all published article URLs (implemented and live-verified: 37 valid XML URL entries, including 12 published article URLs).
2. Test admin audio upload, storage permissions, metadata persistence, player playback and RSS enclosure with a real test episode.
3. Configure a production SMTP provider and test OTP delivery to non-admin addresses; do not advertise reader email sign-in as available until this passes.
4. Enable Supabase leaked-password protection and review Auth redirect/OTP rate limits.
5. Complete real-device mobile QA at 360–430px and tablet breakpoints; source-level keyboard focus trapping and Escape focus restoration have been improved.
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

- Production deployment for commit `6aef804e2d18ec3bd05e5fab23e0448d7116727b` is READY.
- Live sitemap check returned valid XML with 37 URLs: 13 static pages, 12 pillars and 12 published posts.
- Direct browser inspection covered Porishor homepage, archives, listen, writers, collections, one article and unauthenticated /admin redirect; see the findings above.
- Phone-width viewport testing was unavailable; the browser session remained at desktop dimensions. Do not treat mobile layout as visually certified.
- Authenticated admin audio upload/playback, public reader OTP delivery, Lighthouse, cross-browser and WCAG checks remain open.
- Supabase SMTP and leaked-password protection require provider-side configuration/verification; code deployment alone cannot complete those tasks.
