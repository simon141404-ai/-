# Changelog

## 2026-12-22

### Added
- Dynamic XML sitemap endpoint that includes published article URLs from Supabase, with canonical static routes, bounded upstream requests and cache headers.
- Competitive product audit for Porishor against হয়তোবা and চিন্তাপরাধ, including section-by-section findings, prioritized roadmap and verification limits.

### Changed
- Route `/sitemap.xml` to the dynamic sitemap endpoint while preserving the existing robots.txt sitemap declaration.
- Remove the old `public/sitemap.xml` asset because Vercel serves static files before applying rewrites; leaving it in place prevented the dynamic endpoint from receiving sitemap requests.

### Verification
- Production Vercel deployment for commit `6a4cb98008cf1007e9133671aa18d469d1c5e31b` is READY.
- Live check of `https://porishor.vercel.app/sitemap.xml` confirmed valid XML with 37 URLs: 13 static pages, 12 pillar pages and 12 published article URLs.
- Dynamic sitemap now includes article last-modified dates. Continue to monitor after publishing new posts.

### Fixed
- Improve mobile navigation keyboard accessibility: trap Tab focus inside the open drawer and restore focus to the menu trigger when Escape closes it.
- Clarify that the mobile drawer’s “সম্পাদক প্যানেল” link is intentional and the unauthenticated admin route redirects to the login form.
- Record direct browser inspections of Hoytoba, Chintaporadh and Porishor, including homepage, article, collection, writer, footer and audio differences.

- Wrap mobile drawer close event handlers to satisfy TypeScript event-listener signatures.
