import { getDb, getPublishedPosts } from '../services/dataStore';
import { escapeHtml, formatDhakaDate, toBnDigits, updateDocumentMeta } from '../utils/format';

interface ArchiveEntry {
  year: string;
  month: string;
  monthLabel: string;
  posts: ReturnType<typeof getPublishedPosts>;
}

function getArchiveDateParts(isoDate: string): { year: string; month: string; monthLabel: string } {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { year: 'অজানা', month: '00', monthLabel: 'তারিখ অনুপস্থিত' };
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value || '';
  const month = parts.find((part) => part.type === 'month')?.value || '';
  const monthLabel = new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    month: 'long',
  }).format(date);
  return { year, month, monthLabel };
}

export function renderArchivesPage(params: URLSearchParams): string {
  const { settings } = getDb();
  const allPosts = getPublishedPosts();
  const selectedYear = params.get('year') || '';
  const selectedMonth = params.get('month') || '';
  const grouped = new Map<string, ArchiveEntry>();

  for (const post of allPosts) {
    const date = getArchiveDateParts(post.publishedAt);
    const key = date.year + '-' + date.month;
    const entry = grouped.get(key) || { ...date, posts: [] };
    entry.posts.push(post);
    grouped.set(key, entry);
  }

  const archives = [...grouped.values()].sort((a, b) =>
    (b.year + b.month).localeCompare(a.year + a.month),
  );
  const filtered = selectedYear
    ? allPosts.filter((post) => {
        const date = getArchiveDateParts(post.publishedAt);
        return date.year === selectedYear && (!selectedMonth || date.month === selectedMonth);
      })
    : [];
  const selectedLabel = selectedYear
    ? selectedMonth
      ? archives.find((entry) => entry.year === selectedYear && entry.month === selectedMonth)?.monthLabel || selectedMonth
      : selectedYear
    : '';

  updateDocumentMeta({
    title: `প্রবন্ধ আর্কাইভ${selectedYear ? ' — ' + selectedLabel : ''} — ${settings.siteName}`,
    description: 'প্রকাশের বছর ও মাস অনুযায়ী পরিসরের সব প্রকাশিত প্রবন্ধ খুঁজে পড়ুন।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <nav aria-label="অবস্থান নির্দেশক" class="text-xs text-[var(--text-muted)] mb-6 flex items-center gap-2">
        <a href="/" data-link class="hover:text-[var(--accent-text)]">মূলপাতা</a>
        <span aria-hidden="true">/</span>
        <span class="text-[var(--text-primary)]">আর্কাইভ</span>
      </nav>

      <header class="mb-10 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">পরিসরের প্রকাশনা সংগ্রহ</p>
        <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight">প্রবন্ধ আর্কাইভ</h1>
            <p class="text-sm sm:text-base text-[var(--text-secondary)] mt-3 max-w-2xl leading-relaxed">
              প্রকাশের সময় অনুযায়ী সাজানো সব প্রবন্ধ। বছর ও মাস বেছে পুরোনো লেখাও সহজে খুঁজে নিন।
            </p>
          </div>
          <div class="text-sm text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            মোট ${toBnDigits(allPosts.length)}টি প্রকাশিত প্রবন্ধ
          </div>
        </div>
      </header>

      ${selectedYear ? `
        <section class="mb-8">
          <a href="/archives" data-link class="inline-flex items-center gap-2 text-sm font-medium text-[var(--accent-text)] hover:underline">← সব বছরের আর্কাইভ</a>
          <h2 class="font-editorial text-2xl font-bold text-[var(--text-primary)] mt-4">
            ${escapeHtml(selectedMonth ? selectedLabel + ' ' + toBnDigits(selectedYear) : toBnDigits(selectedYear))}
          </h2>
          <p class="text-xs text-[var(--text-muted)] mt-1">${toBnDigits(filtered.length)}টি প্রবন্ধ</p>
        </section>
        ${filtered.length ? `
          <div class="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
            ${filtered.map((post) => `
              <article class="py-5 sm:py-6 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
                <time datetime="${escapeHtml(post.publishedAt)}" class="text-xs text-[var(--text-muted)] tabular-nums sm:w-36 shrink-0 pt-1">${escapeHtml(formatDhakaDate(post.publishedAt))}</time>
                <div class="min-w-0 flex-1">
                  <h3 class="font-editorial text-lg sm:text-xl font-semibold text-[var(--text-primary)] leading-snug">
                    <a href="/post/${escapeHtml(post.slug)}" data-link class="hover:text-[var(--accent-text)] transition-colors">${escapeHtml(post.title)}</a>
                  </h3>
                  <p class="text-sm text-[var(--text-secondary)] leading-relaxed mt-1.5 line-clamp-2">${escapeHtml(post.summary)}</p>
                  <p class="text-xs text-[var(--text-muted)] mt-2">${escapeHtml(post.authorName)} · ${toBnDigits(post.readingMinutes)} মিনিট পাঠ</p>
                </div>
                <a href="/post/${escapeHtml(post.slug)}" data-link aria-label="${escapeHtml(post.title)} পড়ুন" class="text-sm text-[var(--accent-text)] hover:underline shrink-0">পড়ুন →</a>
              </article>
            `).join('')}
          </div>
        ` : `
          <div class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-8 text-center">
            <p class="text-base font-medium text-[var(--text-primary)]">এই সময়ে কোনো প্রকাশিত প্রবন্ধ নেই</p>
            <p class="text-sm text-[var(--text-secondary)] mt-2">অন্য বছর বা মাস নির্বাচন করে দেখুন।</p>
          </div>
        `}
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          ${[...new Set(archives.map((entry) => entry.year))].map((year) => {
            const yearEntries = archives.filter((entry) => entry.year === year);
            const yearCount = yearEntries.reduce((sum, entry) => sum + entry.posts.length, 0);
            return `
              <section class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 sm:p-6">
                <div class="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
                  <h2 class="font-editorial text-2xl font-bold text-[var(--text-primary)]">${toBnDigits(year)}</h2>
                  <span class="text-xs text-[var(--text-muted)]">${toBnDigits(yearCount)}টি লেখা</span>
                </div>
                <ul class="mt-2 divide-y divide-[var(--border-hairline)]">
                  ${yearEntries.map((entry) => `
                    <li>
                      <a href="/archives?year=${encodeURIComponent(entry.year)}&month=${encodeURIComponent(entry.month)}" data-link class="flex items-center justify-between gap-4 py-3 text-sm group">
                        <span class="text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors">${escapeHtml(entry.monthLabel)}</span>
                        <span class="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                          ${toBnDigits(entry.posts.length)}টি
                          <span aria-hidden="true">→</span>
                        </span>
                      </a>
                    </li>
                  `).join('')}
                </ul>
                <a href="/archives?year=${encodeURIComponent(year)}" data-link class="inline-flex mt-3 text-xs font-medium text-[var(--accent-text)] hover:underline">বছরের সব লেখা দেখুন →</a>
              </section>
            `;
          }).join('')}
        </div>
        ${archives.length === 0 ? `
          <div class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-10 text-center">
            <p class="font-medium text-[var(--text-primary)]">এখনো কোনো প্রবন্ধ আর্কাইভে নেই</p>
            <p class="text-sm text-[var(--text-secondary)] mt-2">নতুন প্রবন্ধ প্রকাশিত হলে সেগুলো এখানে বছর ও মাস অনুযায়ী সাজানো হবে।</p>
          </div>
        ` : ''}
      `}
    </div>
  `;
}
