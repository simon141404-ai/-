import { getDb, getPillarById, getPostBySlug, isBookmarked } from '../services/dataStore';
import { READING_LISTS, getReadingListBySlug } from '../data/readingLists';
import { renderEmptyState } from '../components/ui';
import { icons } from '../components/icons';
import { escapeHtml, formatDhakaDate, toBnDigits, updateDocumentMeta } from '../utils/format';

export function renderListsIndexPage(): string {
  const { settings } = getDb();

  updateDocumentMeta({
    title: `পাঠ-তালিকা ও সিরিজ — ${settings.siteName}`,
    description: 'বিষয়ভিত্তিক সাজানো ধারাবাহিক বাংলা প্রবন্ধের পাঠক্রম ও গভীর পাঠের তালিকা।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="mb-10 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">সাজানো পাঠক্রম ও সিরিজ</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight mb-3">
          পাঠ-তালিকাসমূহ
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
          একই ধারার প্রবন্ধগুলোকে একত্রে ক্রমানুসারে সাজানো হয়েছে—যাতে একটি লেখা শেষ করার পর পরের পর্বটি সহজেই পড়তে পারেন এবং বিষয়টির গভীরতর ধারণা তৈরি হয়।
        </p>
      </header>

      <div class="space-y-6">
        ${READING_LISTS.map((list) => {
          const posts = list.postSlugs
            .map((slug) => getPostBySlug(slug, false))
            .filter((p): p is NonNullable<typeof p> => Boolean(p));
          const totalMinutes = posts.reduce((acc, p) => acc + p.readingMinutes, 0);

          return `
            <article class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-6 sm:p-8 transition-colors hover:border-[var(--border-strong)]">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-2">
                <span class="text-[var(--accent-text)] font-medium">${escapeHtml(list.kickerBn)}</span>
                <span class="tabular-nums">${toBnDigits(posts.length)} পর্ব · মোট প্রায় ${toBnDigits(totalMinutes)} মিনিট পাঠ</span>
              </div>
              <h2 class="font-editorial text-2xl font-bold text-[var(--text-primary)] leading-snug mb-2">
                <a href="/lists/${escapeHtml(list.slug)}" data-link class="hover:text-[var(--accent-text)] transition-colors">
                  ${escapeHtml(list.titleBn)}
                </a>
              </h2>
              <p class="text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl mb-5">
                ${escapeHtml(list.descriptionBn)}
              </p>

              <ol class="border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] mb-5">
                ${posts
                  .map(
                    (post, idx) => `
                  <li class="py-3 flex items-baseline justify-between gap-4">
                    <div class="flex items-baseline gap-3 min-w-0">
                      <span class="font-mono text-xs tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(String(idx + 1).padStart(2, '0'))}</span>
                      <a href="/post/${escapeHtml(post.slug)}" data-link class="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)] truncate">
                        ${escapeHtml(post.title)}
                      </a>
                    </div>
                    <span class="text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">${toBnDigits(post.readingMinutes)} মিনিট পাঠ</span>
                  </li>`,
                  )
                  .join('')}
              </ol>

              <div class="flex items-center justify-between gap-4">
                <a
                  href="/lists/${escapeHtml(list.slug)}"
                  data-link
                  class="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline"
                >
                  <span>পূর্ণ তালিকা খুলুন</span>
                  ${icons.arrowRight('w-4 h-4')}
                </a>
                ${
                  posts[0]
                    ? `<a href="/post/${escapeHtml(posts[0].slug)}" data-link class="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-text)]">প্রথম পর্ব থেকে পড়ুন →</a>`
                    : ''
                }
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

export function renderListDetailPage(slug: string): string {
  const { settings } = getDb();
  const list = getReadingListBySlug(slug);

  if (!list) {
    updateDocumentMeta({
      title: `পাঠ-তালিকা পাওয়া যায়নি — ${settings.siteName}`,
      description: 'অনুরোধকৃত পাঠ-তালিকাটি পাওয়া যায়নি।',
      robots: 'noindex, follow',
    });
    return `
      <div class="max-w-3xl mx-auto px-4 py-20">
        ${renderEmptyState(
          'পাঠ-তালিকাটি পাওয়া যায়নি',
          'অনুগ্রহ করে সকল পাঠ-তালিকা থেকে আপনার পছন্দের সিরিজটি নির্বাচন করুন।',
          `<a href="/lists" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">সব পাঠ-তালিকা দেখুন</a>`,
        )}
      </div>
    `;
  }

  const posts = list.postSlugs
    .map((s) => getPostBySlug(s, false))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const totalMinutes = posts.reduce((acc, p) => acc + p.readingMinutes, 0);

  updateDocumentMeta({
    title: `${list.titleBn} — পাঠ-তালিকা — ${settings.siteName}`,
    description: list.descriptionBn,
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <nav aria-label="অবস্থান নির্দেশক" class="text-xs text-[var(--text-muted)] mb-6 flex flex-wrap items-center gap-2">
        <a href="/" data-link class="hover:text-[var(--accent-text)]">মূলপাতা</a>
        <span aria-hidden="true">/</span>
        <a href="/lists" data-link class="hover:text-[var(--accent-text)]">পাঠ-তালিকা</a>
        <span aria-hidden="true">/</span>
        <span class="text-[var(--text-primary)]">${escapeHtml(list.titleBn)}</span>
      </nav>

      <header class="mb-10 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">${escapeHtml(list.kickerBn)}</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight mb-3">
          ${escapeHtml(list.titleBn)}
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl mb-5">
          ${escapeHtml(list.descriptionBn)}
        </p>
        <div class="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)] tabular-nums">
          <span>মোট ${toBnDigits(posts.length)} পর্ব</span>
          <span aria-hidden="true">·</span>
          <span>সম্পূর্ণ পাঠ: প্রায় ${toBnDigits(totalMinutes)} মিনিট</span>
          ${
            posts[0]
              ? `<a href="/post/${escapeHtml(posts[0].slug)}" data-link class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium hover:opacity-90 ml-auto">প্রথম পর্ব পড়ুন ${icons.arrowRight('w-3.5 h-3.5')}</a>`
              : ''
          }
        </div>
      </header>

      <ol class="space-y-4">
        ${posts
          .map((post, idx) => {
            const pillar = getPillarById(post.pillarId);
            const saved = isBookmarked(post.id);
            return `
              <li class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-6 transition-colors hover:border-[var(--border-strong)]">
                <div class="flex items-start justify-between gap-4 mb-2">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span class="font-mono tabular-nums text-[var(--text-muted)]">পর্ব ${toBnDigits(String(idx + 1).padStart(2, '0'))}</span>
                    ${pillar ? `<span aria-hidden="true" class="text-[var(--text-muted)]">·</span><span class="text-[var(--accent-text)] font-medium">${escapeHtml(pillar.nameBn)}</span>` : ''}
                    <span aria-hidden="true" class="text-[var(--text-muted)]">·</span>
                    <span class="tabular-nums text-[var(--text-muted)]">${toBnDigits(post.readingMinutes)} মিনিট পাঠ</span>
                  </div>
                  <button
                    type="button"
                    data-bookmark-toggle="${escapeHtml(post.id)}"
                    aria-label="${saved ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
                    class="p-1.5 -mt-1 -mr-1 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
                  >
                    ${saved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}
                  </button>
                </div>
                <h2 class="font-editorial text-xl font-bold text-[var(--text-primary)] leading-snug mb-2">
                  <a href="/post/${escapeHtml(post.slug)}" data-link class="hover:text-[var(--accent-text)] transition-colors">
                    ${escapeHtml(post.title)}
                  </a>
                </h2>
                <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
                  ${escapeHtml(post.summary)}
                </p>
                <div class="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>${escapeHtml(post.authorName)} · <span class="tabular-nums">${escapeHtml(formatDhakaDate(post.publishedAt))}</span></span>
                  <a href="/post/${escapeHtml(post.slug)}" data-link class="inline-flex items-center gap-1 text-[var(--accent-text)] font-medium hover:underline">
                    পড়ুন ${icons.arrowRight('w-3.5 h-3.5')}
                  </a>
                </div>
              </li>
            `;
          })
          .join('')}
      </ol>
    </div>
  `;
}
