import type { Post } from '../types';
import { getDb, getPillarById, getPublishedPosts } from '../services/dataStore';
import { renderArticleCard, renderEmptyState } from '../components/ui';
import { escapeHtml, toBnDigits, updateDocumentMeta } from '../utils/format';

export interface WriterSummary {
  name: string;
  postCount: number;
  lastPublishedAt: string;
  posts: Post[];
}

export function getWriterSummaries(): WriterSummary[] {
  const groups = new Map<string, Post[]>();
  for (const post of getPublishedPosts()) {
    const name = post.authorName.trim() || 'সম্পাদনা পর্ষদ';
    const current = groups.get(name) || [];
    current.push(post);
    groups.set(name, current);
  }

  return [...groups.entries()]
    .map(([name, posts]) => ({
      name,
      postCount: posts.length,
      lastPublishedAt: posts[0]?.publishedAt || '',
      posts,
    }))
    .sort((a, b) => b.postCount - a.postCount || b.lastPublishedAt.localeCompare(a.lastPublishedAt));
}

function writerHref(name: string): string {
  return `/writer/${encodeURIComponent(name)}`;
}

export function getWriterMonogram(name: string): string {
  const value = (name || 'ল').trim();
  try {
    const Segmenter = (Intl as unknown as {
      Segmenter?: new (lang: string, options: { granularity: 'grapheme' }) => {
        segment: (text: string) => Iterable<{ segment: string }>;
      };
    }).Segmenter;
    if (Segmenter) return Array.from(new Segmenter('bn', { granularity: 'grapheme' }).segment(value))[0]?.segment || 'ল';
  } catch {}
  return Array.from(value)[0] || 'ল';
}

function pageNav(name: string, page: number, totalPages: number): string {
  const href = (number: number) => `${writerHref(name)}?page=${number}`;
  return `
    <nav aria-label="লেখকের প্রবন্ধ পৃষ্ঠা" class="mt-12 pt-7 border-t border-[var(--border-hairline)] flex items-center justify-between gap-3 flex-wrap">
      ${page > 1
        ? `<a data-link href="${escapeHtml(href(page - 1))}" class="px-4 py-2 rounded-full border border-[var(--border-strong)] text-sm text-[var(--text-primary)]">← নতুন</a>`
        : `<span aria-disabled="true" class="px-4 py-2 rounded-full border border-[var(--border-hairline)] text-sm text-[var(--text-muted)] opacity-50">← নতুন</span>`}
      <div class="flex items-center gap-1.5">
        ${Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => number === page
          ? `<span aria-current="page" class="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] inline-flex items-center justify-center text-sm font-semibold">${toBnDigits(number)}</span>`
          : `<a data-link href="${escapeHtml(href(number))}" class="w-9 h-9 rounded-full border border-[var(--border-hairline)] inline-flex items-center justify-center text-sm text-[var(--text-secondary)] hover:border-[var(--accent)]">${toBnDigits(number)}</a>`).join('')}
      </div>
      ${page < totalPages
        ? `<a data-link href="${escapeHtml(href(page + 1))}" class="px-4 py-2 rounded-full border border-[var(--border-strong)] text-sm text-[var(--text-primary)]">পুরোনো →</a>`
        : `<span aria-disabled="true" class="px-4 py-2 rounded-full border border-[var(--border-hairline)] text-sm text-[var(--text-muted)] opacity-50">পুরোনো →</span>`}
    </nav>
  `;
}

export function renderWritersPage(): string {
  const { settings } = getDb();
  const writers = getWriterSummaries();
  updateDocumentMeta({
    title: `লেখক ও অবদানকারী • ${settings.siteName}`,
    description: 'পরিসরে প্রকাশিত প্রবন্ধের লেখক ও নিয়মিত অবদানকারীদের সূচি।',
    robots: writers.length ? 'index, follow' : 'noindex, follow',
  });

  return `
    <div class="page-enter max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="mb-10 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">লেখক পরিচিতি</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">লেখক ও অবদানকারী</h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">প্রতিটি লেখার পেছনে থাকা কণ্ঠ ও চিন্তাকে খুঁজে নিন। লেখকের নাম নির্বাচন করলে তাঁর প্রকাশিত সব প্রবন্ধ এক জায়গায় পাবেন।</p>
        <p class="mt-4 text-xs text-[var(--text-muted)] tabular-nums">মোট ${toBnDigits(writers.length)} জন লেখক · ${toBnDigits(writers.reduce((sum, writer) => sum + writer.postCount, 0))}টি প্রকাশিত লেখা</p>
      </header>
      ${writers.length ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${writers.map((writer, index) => `
            <a data-link href="${escapeHtml(writerHref(writer.name))}" class="group flex items-center gap-4 p-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-soft)] transition-all">
              <span class="w-14 h-14 rounded-full shrink-0 grid place-items-center bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--accent-text)] font-editorial text-xl font-bold">${escapeHtml(getWriterMonogram(writer.name))}</span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors truncate">${escapeHtml(writer.name)}</span>
                <span class="block mt-1 text-xs text-[var(--text-muted)] tabular-nums">${toBnDigits(writer.postCount)}টি লেখা</span>
              </span>
              <span class="text-xs text-[var(--accent-text)]">দেখুন →</span>
            </a>
          `).join('')}
        </div>
      ` : renderEmptyState('এখনো কোনো লেখক পাওয়া যায়নি', 'প্রথম প্রবন্ধ প্রকাশিত হলে লেখকের তালিকা এখানে দেখা যাবে.') }
    </div>
  `;
}

export function renderWriterPage(name: string, params?: URLSearchParams): string {
  const { settings } = getDb();
  const writer = getWriterSummaries().find((item) => item.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase());
  if (!writer) {
    updateDocumentMeta({
      title: `লেখক পাওয়া যায়নি • ${settings.siteName}`,
      description: 'অনুরোধকৃত লেখকের তথ্য পাওয়া যায়নি।',
      robots: 'noindex, follow',
    });
    return `<div class="max-w-3xl mx-auto px-4 py-20">${renderEmptyState('লেখক পাওয়া যায়নি', 'লেখকের নাম বা ঠিকানা পরীক্ষা করে আবার চেষ্টা করুন.', '<a href="/writers" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">সব লেখক দেখুন</a>')}</div>`;
  }

  const rawPage = Number(params?.get('page') || '1');
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(writer.posts.length / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number.isFinite(rawPage) ? Math.floor(rawPage) : 1));
  const posts = writer.posts.slice((page - 1) * pageSize, page * pageSize);
  const pillarCounts = new Map<string, number>();
  writer.posts.forEach((post) => pillarCounts.set(post.pillarId, (pillarCounts.get(post.pillarId) || 0) + 1));

  updateDocumentMeta({
    title: `${writer.name} • লেখক • ${settings.siteName}`,
    description: `${writer.name}-এর ${writer.postCount}টি প্রকাশিত প্রবন্ধ ও পাঠতালিকা।`,
    robots: 'index, follow',
    ogType: 'profile',
  });

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <nav aria-label="অবস্থান নির্দেশক" class="text-xs text-[var(--text-muted)] mb-6 flex flex-wrap items-center gap-2">
        <a href="/" data-link class="hover:text-[var(--accent-text)]">মূলপাতা</a><span>/</span>
        <a href="/writers" data-link class="hover:text-[var(--accent-text)]">লেখক</a><span>/</span>
        <span class="text-[var(--text-primary)]">${escapeHtml(writer.name)}</span>
      </nav>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-start">
        <main class="lg:col-span-8 xl:col-span-9 min-w-0">
          <header class="mb-9 pb-8 border-b border-[var(--border-hairline)]">
            <div class="flex flex-col sm:flex-row sm:items-center gap-5">
              <span class="w-20 h-20 rounded-full shrink-0 grid place-items-center bg-[var(--accent-soft)] border border-[var(--glass-border)] text-[var(--accent-text)] font-editorial text-3xl font-bold">${escapeHtml(getWriterMonogram(writer.name))}</span>
              <div>
                <p class="text-xs font-medium text-[var(--accent-text)] mb-1">লেখক</p>
                <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">${escapeHtml(writer.name)}</h1>
                <p class="mt-2 text-sm text-[var(--text-secondary)] tabular-nums">${toBnDigits(writer.postCount)}টি প্রকাশিত লেখা · ${toBnDigits(totalPages)} পৃষ্ঠা</p>
              </div>
            </div>
            ${pillarCounts.size ? `
              <div class="mt-6 flex flex-wrap gap-2">
                ${[...pillarCounts.entries()].sort((a,b) => b[1]-a[1]).slice(0,6).map(([id,count]) => {
                  const pillar = getPillarById(id);
                  return pillar ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)] text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)]">${escapeHtml(pillar.nameBn)} · ${toBnDigits(count)}</a>` : '';
                }).join('')}
              </div>
            ` : ''}
          </header>
          <div class="flex items-baseline justify-between gap-3 mb-6">
            <h2 class="font-editorial text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">প্রকাশিত লেখা</h2>
            <span class="text-xs text-[var(--text-muted)] tabular-nums">${toBnDigits(writer.postCount)}টি লেখা · পৃষ্ঠা ${toBnDigits(page)} / ${toBnDigits(totalPages)}</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-10">${posts.map(renderArticleCard).join('')}</div>
          ${totalPages > 1 ? pageNav(writer.name, page, totalPages) : ''}
        </main>
        <aside class="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 space-y-5">
          <section class="other-categories-widget">
            <h2 class="widget-title mb-3">লেখক সূচি</h2>
            <ul class="space-y-2">
              ${getWriterSummaries().filter((item) => item.name !== writer.name).slice(0,8).map((item) => `
                <li><a data-link href="${escapeHtml(writerHref(item.name))}" class="flex items-center gap-2.5 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-text)]">
                  <span class="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] grid place-items-center text-xs font-semibold">${escapeHtml(getWriterMonogram(item.name))}</span>
                  <span class="min-w-0 flex-1 truncate">${escapeHtml(item.name)}</span><span class="text-xs tabular-nums">${toBnDigits(item.postCount)}</span>
                </a></li>
              `).join('')}
            </ul>
            <a data-link href="/writers" class="mt-4 inline-flex text-sm font-medium text-[var(--accent-text)] hover:underline">সব লেখক দেখুন →</a>
          </section>
          <section class="p-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
            <h2 class="font-editorial text-lg font-semibold text-[var(--text-primary)]">পাঠ-তালিকা</h2>
            <p class="text-sm text-[var(--text-secondary)] mt-1 mb-3">বিষয়ভিত্তিক ধারাবাহিক প্রবন্ধ একসাথে পড়ুন।</p>
            <a data-link href="/collections" class="text-sm text-[var(--accent-text)] font-medium">সিরিজ ও সংগ্রহ দেখুন →</a>
          </section>
        </aside>
      </div>
    </div>
  `;
}
