# Changelog

## 2026-12-22

### Added
- Dynamic XML sitemap endpoint that includes published article URLs from Supabase, with canonical static routes, bounded upstream requests and cache headers.
- Competitive product audit for Porishor against হয়তোবা and চিন্তাপরাধ, including section-by-section findings, prioritized roadmap and verification limits.

### Changed
- Route `/sitemap.xml` to the dynamic sitemap endpoint while preserving the existing robots.txt sitemap declaration.

### Verification
- Pending CI and production deployment for this change. Do not treat the sitemap endpoint as live until the Vercel deployment is READY and the endpoint returns valid XML.
