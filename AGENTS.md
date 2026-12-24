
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
