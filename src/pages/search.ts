import { getActivePillars, getDb, getPostCountByTopic, searchPublishedPosts } from '../services/dataStore';
import { renderArticleCard, renderEmptyState } from '../components/ui';
import { icons } from '../components/icons';
import { escapeHtml, toBnDigits, updateDocumentMeta } from '../utils/format';

export function renderSearchPage(params: URLSearchParams): string {
  const { settings, topics } = getDb();
  const pillars = getActivePillars();
  const q = params.get('q') || '';
  const pillarSlug = params.get('pillar') || '';
  const topicSlug = params.get('topic') || '';
  const sort: 'latest' | 'popular' = params.get('sort') === 'popular' ? 'popular' : 'latest';
  const author = params.get('author') || '';
  const audioOnly = params.get('audio') === '1';
  const minRead = params.has('minRead') ? Number(params.get('minRead')) : undefined;
  const maxRead = params.has('maxRead') ? Number(params.get('maxRead')) : undefined;
  const from = params.get('from') || '';
  const to = params.get('to') || '';

  const results = searchPublishedPosts({ q, pillarSlug, topicSlug, author, audioOnly, minRead, maxRead, from, to, sort });
  const visibleTopics = topics.filter((t) => {
    if (!t.isActive) return false;
    if (pillarSlug) {
      const p = pillars.find((pl) => pl.slug === pillarSlug);
      if (p && t.pillarId !== p.id) return false;
    }
    return settings.showEmptyTopicsInNav || getPostCountByTopic(t.id) > 0;
  });

  updateDocumentMeta({
    title: q ? `“${q}” অনুসন্ধানের ফলাফল • ${settings.siteName}` : `অনুসন্ধান • ${settings.siteName}`,
    description: 'বাংলা ও ইংরেজি কীওয়ার্ড, স্তম্ভ এবং বিষয় অনুযায়ী প্রবন্ধ অনুসন্ধান করুন।',
    robots: 'noindex, follow',
  });

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <header class="mb-10 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">তথ্য ও প্রবন্ধ অনুসন্ধান</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-6">
          কী পড়তে চান?
        </h1>

        <form id="search-page-form" class="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div class="md:col-span-5 relative">
            <label for="sp-q" class="sr-only">অনুসন্ধানের শব্দ</label>
            <input
              id="sp-q"
              name="q"
              type="search"
              value="${escapeHtml(q)}"
              placeholder="শিরোনাম, বিষয়বস্তু বা লেখকের নাম লিখুন..."
              class="w-full h-11 pl-4 pr-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <span class="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none">${icons.search('w-4 h-4')}</span>
          </div>

          <div class="md:col-span-3">
            <label for="sp-pillar" class="sr-only">স্তম্ভ</label>
            <select id="sp-pillar" name="pillar" class="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">সকল স্তম্ভ</option>
              ${pillars.map((p) => `<option value="${escapeHtml(p.slug)}" ${p.slug === pillarSlug ? 'selected' : ''}>${escapeHtml(p.nameBn)}</option>`).join('')}
            </select>
          </div>

          <div class="md:col-span-2">
            <label for="sp-topic" class="sr-only">বিষয়</label>
            <select id="sp-topic" name="topic" class="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="">সকল বিষয়</option>
              ${visibleTopics.map((t) => `<option value="${escapeHtml(t.slug)}" ${t.slug === topicSlug ? 'selected' : ''}>${escapeHtml(t.nameBn)}</option>`).join('')}
            </select>
          </div>

          <div class="md:col-span-2">
            <label for="sp-sort" class="sr-only">ক্রম</label>
            <select id="sp-sort" name="sort" class="w-full h-11 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="latest" ${sort === 'latest' ? 'selected' : ''}>সর্বশেষ</option>
              <option value="popular" ${sort === 'popular' ? 'selected' : ''}>জনপ্রিয়</option>
            </select>
          </div>
          <div class="md:col-span-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
            <div><label for="sp-author" class="block text-xs text-[var(--text-muted)] mb-1">লেখক</label><input id="sp-author" type="search" value="${escapeHtml(author)}" placeholder="লেখকের নাম" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" /></div>
            <div><label for="sp-min-read" class="block text-xs text-[var(--text-muted)] mb-1">সর্বনিম্ন পাঠ (মিনিট)</label><input id="sp-min-read" type="number" min="1" max="240" value="${minRead ?? ''}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" /></div>
            <div><label for="sp-max-read" class="block text-xs text-[var(--text-muted)] mb-1">সর্বোচ্চ পাঠ (মিনিট)</label><input id="sp-max-read" type="number" min="1" max="240" value="${maxRead ?? ''}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" /></div>
            <div><label for="sp-from" class="block text-xs text-[var(--text-muted)] mb-1">প্রকাশের শুরু</label><input id="sp-from" type="date" value="${escapeHtml(from)}" class="w-full h-10 px-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" /></div>
            <div><label for="sp-to" class="block text-xs text-[var(--text-muted)] mb-1">প্রকাশের শেষ</label><input id="sp-to" type="date" value="${escapeHtml(to)}" class="w-full h-10 px-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" /></div>
            <label class="flex items-center gap-2 self-end min-h-10 text-xs text-[var(--text-secondary)]"><input id="sp-audio" type="checkbox" ${audioOnly ? 'checked' : ''} class="accent-[var(--accent)]" /> শুধু অডিও</label>
          </div>
        </form>
      </header>

      <div class="flex items-center justify-between mb-6 text-sm text-[var(--text-muted)]">
        <span class="tabular-nums">${toBnDigits(results.length)}টি প্রবন্ধ পাওয়া গেছে${q ? ` (“${escapeHtml(q)}” এর জন্য)` : ''}</span>
        ${
          q || pillarSlug || topicSlug
            ? `<a href="/search" data-link class="text-[var(--accent-text)] font-medium hover:underline">ফিল্টার পরিষ্কার করুন</a>`
            : ''
        }
      </div>

      ${
        results.length > 0
          ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">${results.map(renderArticleCard).join('')}</div>`
          : renderEmptyState(
              'কিছু পাওয়া যায়নি',
              'অন্য বানানে, ছোট কীওয়ার্ডে বা ভিন্ন স্তম্ভ বেছে আবার চেষ্টা করুন।',
              `<div class="flex flex-wrap items-center justify-center gap-3">
                <a href="/search" data-link class="inline-flex px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:opacity-90 transition-opacity">সব প্রবন্ধ দেখুন</a>
                <a href="/pillars" data-link class="inline-flex px-5 py-2.5 rounded-full border border-[var(--border-strong)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors">স্তম্ভ ঘেঁটে দেখুন</a>
              </div>`,
            )
      }
    </div>
  `;
}

export function bindSearchPageEvents(navigate: (url: string) => void): void {
  const form = document.getElementById('search-page-form') as HTMLFormElement | null;
  const qEl = document.getElementById('sp-q') as HTMLInputElement | null;
  const pillarEl = document.getElementById('sp-pillar') as HTMLSelectElement | null;
  const topicEl = document.getElementById('sp-topic') as HTMLSelectElement | null;
  const sortEl = document.getElementById('sp-sort') as HTMLSelectElement | null;
  const authorEl = document.getElementById('sp-author') as HTMLInputElement | null;
  const audioEl = document.getElementById('sp-audio') as HTMLInputElement | null;
  const minReadEl = document.getElementById('sp-min-read') as HTMLInputElement | null;
  const maxReadEl = document.getElementById('sp-max-read') as HTMLInputElement | null;
  const fromEl = document.getElementById('sp-from') as HTMLInputElement | null;
  const toEl = document.getElementById('sp-to') as HTMLInputElement | null;
  if (!form || !qEl || !pillarEl || !topicEl || !sortEl || !authorEl || !audioEl || !minReadEl || !maxReadEl || !fromEl || !toEl) return;

  const pushSearch = () => {
    const sp = new URLSearchParams();
    if (qEl.value.trim()) sp.set('q', qEl.value.trim());
    if (pillarEl.value) sp.set('pillar', pillarEl.value);
    if (topicEl.value) sp.set('topic', topicEl.value);
    if (sortEl.value === 'popular') sp.set('sort', 'popular');
    if (authorEl.value.trim()) sp.set('author', authorEl.value.trim());
    if (audioEl.checked) sp.set('audio', '1');
    if (minReadEl.value) sp.set('minRead', minReadEl.value);
    if (maxReadEl.value) sp.set('maxRead', maxReadEl.value);
    if (fromEl.value) sp.set('from', fromEl.value);
    if (toEl.value) sp.set('to', toEl.value);
    const qs = sp.toString();
    navigate(qs ? `/search?${qs}` : '/search');
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    pushSearch();
  });

  pillarEl.addEventListener('change', () => {
    topicEl.value = '';
    pushSearch();
  });
  topicEl.addEventListener('change', pushSearch);
  sortEl.addEventListener('change', pushSearch);
  audioEl.addEventListener('change', pushSearch);
  authorEl.addEventListener('change', pushSearch);
  [minReadEl, maxReadEl, fromEl, toEl].forEach((input) => input.addEventListener('change', pushSearch));
}
