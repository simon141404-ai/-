# Changelog

## 2026-12-22

### Added
- Dynamic XML sitemap endpoint that includes published article URLs from Supabase, with canonical static routes, bounded upstream requests and cache headers.
- Competitive product audit for Porishor against হয়তোবা and চিন্তাপরাধ, including section-by-section findings, prioritized roadmap and verification limits.

### Changed
- Route `/sitemap.xml` to the dynamic sitemap endpoint while preserving the existing robots.txt sitemap declaration.
- Remove the old `public/sitemap.xml` asset because Vercel serves static files before applying rewrites; leaving it in place prevented the dynamic endpoint from receiving sitemap requests.

### Verification
- The first production check exposed the static-file precedence issue: the old 23-URL sitemap was still served.
- This correction removes that static asset. Recheck the public sitemap after the follow-up deployment and confirm it includes the current published article URLs before marking sitemap SEO complete.
