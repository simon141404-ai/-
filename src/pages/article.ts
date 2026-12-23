import {
  getCompletedPosts,
  getDb,
  getPillarById,
  getPostBySlug,
  getPublishedPosts,
  getRelatedPosts,
  getTopicById,
  isBookmarked,
  markPostCompleted,
  recordPostView,
} from '../services/dataStore';
import { getReaderPrefs, saveReaderPrefs } from '../services/readerPrefs';
import { trackActiveReaders } from '../services/presenceTracker';
import { startAudioReading, pauseAudioReading, resumeAudioReading, stopAudioReading, setAudioReadingRate, getAudioReadingVoices, setAudioReadingVoice } from '../services/audioReader';
import { renderArticleCard, renderEmptyState, showToast } from '../components/ui';
import { icons } from '../components/icons';
import {
  escapeHtml,
  formatDhakaDate,
  formatEnglishDhakaDate,
  formatCompactCount,
  injectTocIds,
  sanitizeArticleHtml,
  toBnDigits,
  updateDocumentMeta,
} from '../utils/format';

let cleanupArticleListeners: (() => void) | null = null;

export function disposeArticleListeners(): void {
  if (cleanupArticleListeners) {
    cleanupArticleListeners();
    cleanupArticleListeners = null;
  }
}

export function renderArticlePage(slug: string): string {
  disposeArticleListeners();
  const { settings } = getDb();
  const post = getPostBySlug(slug, false);

  if (!post) {
    updateDocumentMeta({
      title: `প্রবন্ধ পাওয়া যায়নি — ${settings.siteName}`,
      description: 'অনুরোধকৃত প্রবন্ধটি পাওয়া যায়নি।',
      robots: 'noindex, follow',
    });
    return `<div class="max-w-3xl mx-auto px-4 py-20">${renderEmptyState('প্রবন্ধটি পাওয়া যায়নি', 'হয়তো লিংকটি পরিবর্তিত হয়েছে অথবা লেখাটি এখনো খসড়া অবস্থায় রয়েছে।', `<a href="/" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">মূলপাতায় ফিরে যান</a>`)}</div>`;
  }

  recordPostView(post.id);
  const pillar = getPillarById(post.pillarId);
  const topic = getTopicById(post.topicId);
  const saved = isBookmarked(post.id);
  const alreadyCompleted = getCompletedPosts().includes(post.id);
  const safeHtml = sanitizeArticleHtml(post.bodyHtml);
  const { html: bodyWithIds, toc } = injectTocIds(safeHtml);
  const related = getRelatedPosts(post, 3);
  const publicationOrder = getPublishedPosts();
  const currentPublicationIndex = publicationOrder.findIndex((item) => item.id === post.id);
  const previousPost = currentPublicationIndex >= 0 ? publicationOrder[currentPublicationIndex + 1] : undefined;
  const nextPost = currentPublicationIndex > 0 ? publicationOrder[currentPublicationIndex - 1] : undefined;
  const readerPrefs = getReaderPrefs();
  const fontSizePct = readerPrefs.sizePct;

  updateDocumentMeta({
    title: `${post.title} — ${settings.siteName}`,
    description: post.summary,
    robots: 'index, follow',
    ogType: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: post.summary,
      inLanguage: 'bn',
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      author: { '@type': 'Person', name: post.authorName },
      publisher: { '@type': 'Organization', name: settings.siteName },
    },
  });

  const showUpdated = post.updatedAt && post.updatedAt.slice(0, 10) !== post.publishedAt.slice(0, 10);

  return `
    <!-- Thin Reading Progress Track directly below sticky header -->
    <div id="reading-progress-track" class="no-print fixed top-16 left-0 right-0 h-[3px] z-30 bg-[var(--border-hairline)]">
      <div id="reading-progress-bar" class="h-full bg-[var(--accent)] origin-left" style="transform: scaleX(0); width: 100%;"></div>
    </div>

    <div class="page-enter bg-[var(--bg-reading)] border-b border-[var(--border-hairline)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <!-- Breadcrumb -->
        <nav aria-label="অবস্থান নির্দেশক" class="no-print text-xs text-[var(--text-muted)] mb-6 flex flex-wrap items-center gap-2">
          <a href="/" data-link class="hover:text-[var(--accent-text)]">মূলপাতা</a>
          <span aria-hidden="true">/</span>
          ${pillar ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="hover:text-[var(--accent-text)]">${escapeHtml(pillar.nameBn)}</a><span aria-hidden="true">/</span>` : ''}
          ${topic ? `<a href="/topic/${escapeHtml(topic.slug)}" data-link class="hover:text-[var(--accent-text)]">${escapeHtml(topic.nameBn)}</a>` : ''}
        </nav>

        <!-- Article Header -->
        <header class="max-w-3xl mb-8">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--accent-text)] font-medium mb-3">
            ${pillar ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="hover:underline">${escapeHtml(pillar.nameBn)}</a>` : ''}
            ${topic ? `<span aria-hidden="true">·</span><a href="/topic/${escapeHtml(topic.slug)}" data-link class="text-[var(--text-muted)] hover:text-[var(--accent-text)]">${escapeHtml(topic.nameBn)}</a>` : ''}
          </div>
          <h1 class="font-editorial text-3xl sm:text-4xl lg:text-[2.6rem] font-bold leading-[1.28] text-[var(--text-primary)] mb-5">
            ${escapeHtml(post.title)}
          </h1>
          <p class="text-lg text-[var(--text-secondary)] leading-relaxed mb-6">
            ${escapeHtml(post.summary)}
          </p>

          <!-- Meta & Reading Controls Row -->
          <div class="pt-5 pb-5 border-t border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="text-xs text-[var(--text-muted)] space-y-1">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <a href="/writer/${encodeURIComponent(post.authorName)}" data-link class="font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)] hover:underline underline-offset-2">${escapeHtml(post.authorName)}</a>
                <span aria-hidden="true">·</span>
                <span class="tabular-nums">${escapeHtml(formatEnglishDhakaDate(post.publishedAt))}</span>
                <span aria-hidden="true">·</span>
                <span class="tabular-nums">${formatCompactCount(post.totalViews)} views</span>
                ${showUpdated ? `<span aria-hidden="true">·</span><span class="tabular-nums">হালনাগাদ: ${escapeHtml(formatDhakaDate(post.updatedAt))}</span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5 tabular-nums">
                <span>আনুমানিক ${toBnDigits(post.readingMinutes)} মিনিট পাঠ (${toBnDigits(post.wordCount)} শব্দ)</span>
                <span aria-hidden="true" class="no-print">·</span>
                <span id="remaining-read-time" class="no-print text-[var(--accent-text)] font-medium">${toBnDigits(post.readingMinutes)} মিনিটের মধ্যে ${toBnDigits(post.readingMinutes)} মিনিট বাকি</span>
                <span
                  class="no-print inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full liquid-reader-badge text-[11px] font-medium text-[var(--text-primary)] ml-0.5"
                  title="বর্তমানে খোলা ব্রাউজার ট্যাব অনুযায়ী রিয়েলটাইম পাঠক সংখ্যা (মাল্টি-ডিভাইস কাউন্টের জন্য Supabase/Firebase যুক্ত করা যাবে)"
                >
                  <span class="pulse-dot" aria-hidden="true"></span>
                  <span data-live-readers-text>১ জন এখন পড়ছেন</span>
                </span>
              </div>
            </div>

            <!-- Action Controls -->
            <div class="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-bookmark-toggle="${escapeHtml(post.id)}"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                ${saved ? icons.bookmarkFill('w-3.5 h-3.5 text-[var(--accent-text)]') : icons.bookmark('w-3.5 h-3.5')}
                <span>${saved ? 'সংরক্ষিত' : 'সংরক্ষণ'}</span>
              </button>

              <button
                type="button"
                id="article-copy-link"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                ${icons.link('w-3.5 h-3.5')}
                <span>লিংক কপি</span>
              </button>

              <button
                type="button"
                id="article-share-btn"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                ${icons.share('w-3.5 h-3.5')}
                <span>শেয়ার</span>
              </button>

              <button
                type="button"
                id="article-print-btn"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                ${icons.printer('w-3.5 h-3.5')}
                <span>প্রিন্ট / PDF</span>
              </button>
            </div>
          </div>
        </header>

        <!-- Cover Image (if available) -->
        ${
          post.coverImageUrl
            ? `
          <figure class="max-w-4xl mb-10">
            <div class="aspect-[16/9] w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <img
                src="${escapeHtml(post.coverImageUrl)}"
                alt="${escapeHtml(post.coverAlt || post.title)}"
                referrerpolicy="no-referrer"
                class="w-full h-full object-cover"
                onerror="this.parentElement.parentElement.style.display='none';"
              />
            </div>
            ${post.coverCaption ? `<figcaption class="mt-2.5 text-xs text-[var(--text-muted)]">${escapeHtml(post.coverCaption)}</figcaption>` : ''}
          </figure>`
            : ''
        }

<section class="max-w-4xl mb-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5" aria-label="অডিওতে শুনুন"><div class="flex flex-wrap items-center justify-between gap-3"><div><div class="text-sm font-semibold text-[var(--text-primary)]">প্রবন্ধটি শুনুন</div><p class="text-xs text-[var(--text-muted)] mt-1">বাংলা টেক্সট-টু-স্পিচ · ভয়েস ডিভাইসভেদে আলাদা হতে পারে</p></div><a href="/listen" data-link class="text-xs font-medium text-[var(--accent-text)] hover:underline">অডিও পাঠাগার →</a></div><div class="mt-3 flex flex-wrap items-center gap-2"><button type="button" id="article-audio-play" class="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-semibold">▶ শুনুন</button><button type="button" id="article-audio-pause" class="px-3 py-2 rounded-full border border-[var(--border-hairline)] text-xs">বিরতি</button><button type="button" id="article-audio-resume" class="px-3 py-2 rounded-full border border-[var(--border-hairline)] text-xs">চালু</button><button type="button" id="article-audio-stop" class="px-3 py-2 rounded-full border border-[var(--border-hairline)] text-xs">বন্ধ</button><label class="text-xs text-[var(--text-muted)]">ভয়েস <select id="article-audio-voice" class="ml-1 max-w-[190px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs"><option value="">স্বয়ংক্রিয় বাংলা ভয়েস</option></select></label><label class="text-xs text-[var(--text-muted)] ml-auto">গতি <select id="article-audio-rate" class="ml-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs"><option value="0.8">০.৮×</option><option value="1" selected>১×</option><option value="1.15">১.১৫×</option><option value="1.3">১.৩×</option><option value="1.5">১.৫×</option></select></label></div><p id="article-audio-status" class="mt-2 text-[11px] text-[var(--text-muted)]" aria-live="polite">শোনার জন্য Play চাপুন।</p></section>

        <!-- Two-Column Asymmetric Reading Canvas (Body + Sticky Margin Rail) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <article id="article-body-container" class="lg:col-span-8">
            <div class="article-prose" lang="bn">
              ${bodyWithIds}
            </div>

            <!-- End-of-article IntersectionObserver sentinel -->
            <div id="article-end-marker" class="h-1 w-full"></div>

            <!-- Completed Reading Indicator -->
            <div
              id="completed-reading-banner"
              class="mt-10 p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity ${alreadyCompleted ? 'opacity-100' : 'opacity-65'}"
            >
              <div class="flex items-start gap-3">
                <span class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${alreadyCompleted ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]' : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'}" id="completed-icon">
                  ${icons.check('w-4 h-4')}
                </span>
                <div>
                  <div id="completed-title" class="text-sm font-semibold text-[var(--text-primary)]">
                    ${alreadyCompleted ? 'পাঠ সম্পন্ন হয়েছে' : 'প্রবন্ধের সমাপ্তি'}
                  </div>
                  <p class="text-xs text-[var(--text-muted)] mt-0.5">
                    কোনো তথ্যগত সংশোধনী বা পরামর্শ থাকলে আমাদের জানান।
                  </p>
                </div>
              </div>
              <a href="/contact" data-link class="no-print text-xs font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0">
                মতামত জানান
              </a>
            </div>
          </article>

          <!-- Sticky Margin Rail: Live Progress Card + Circular Liquid Glass Actions + Font Controls + Table of Contents -->
          <aside class="no-print lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <!-- Scroll-based Reading Progress & Live Readers Card -->
            <div class="p-5 rounded-2xl liquid-reader-badge space-y-4">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="inline-flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <span class="pulse-dot" aria-hidden="true"></span>
                  <span data-live-readers-text>১ জন এখন এটি পড়ছেন</span>
                </span>
                <span id="rail-progress-pct" class="font-mono text-[11px] tabular-nums text-[var(--accent-text)] font-semibold">০%</span>
              </div>

              <div class="space-y-2">
                <div class="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    id="rail-progress-fill"
                    class="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150 ease-out"
                    style="width: 0%;"
                  ></div>
                </div>
                <p id="rail-time-left" class="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                  ${toBnDigits(post.readingMinutes)} মিনিটের মধ্যে ${toBnDigits(post.readingMinutes)} মিনিট বাকি
                </p>
              </div>

              <!-- 4 Sticky Circular Liquid Glass Action Buttons (Share, Print, Bookmark, Aa) -->
              <div class="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-rail-share
                  aria-label="প্রবন্ধ শেয়ার করুন"
                  title="শেয়ার"
                  class="liquid-fab"
                >
                  ${icons.share('w-4 h-4')}
                </button>
                <button
                  type="button"
                  data-rail-print
                  aria-label="প্রিন্ট বা PDF সংরক্ষণ"
                  title="প্রিন্ট / PDF"
                  class="liquid-fab"
                >
                  ${icons.printer('w-4 h-4')}
                </button>
                <button
                  type="button"
                  data-bookmark-toggle="${escapeHtml(post.id)}"
                  aria-label="${saved ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
                  title="${saved ? 'সংরক্ষিত' : 'সংরক্ষণ'}"
                  class="liquid-fab ${saved ? 'text-[var(--accent-text)] border-[var(--accent)]' : ''}"
                >
                  ${saved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}
                </button>
                <button
                  type="button"
                  data-rail-open-aa
                  aria-label="পড়ার ফন্ট ও থিম সেটিংস"
                  title="পড়ার সেটিংস (Aa)"
                  class="liquid-fab font-editorial font-bold text-sm"
                >
                  Aa
                </button>
              </div>
            </div>

            <div class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/55">
              <h2 class="text-xs font-semibold text-[var(--text-muted)] mb-3">পড়ার সুবিধা</h2>
              <div class="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-hairline)]">
                <span class="text-xs text-[var(--text-secondary)]">অক্ষরের আকার</span>
                <div class="inline-flex items-center gap-1">
                  <button type="button" id="font-dec" aria-label="অক্ষর ছোট করুন" class="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">অ-</button>
                  <span id="font-size-val" class="text-xs tabular-nums w-10 text-center text-[var(--text-muted)]">${toBnDigits(fontSizePct)}%</span>
                  <button type="button" id="font-inc" aria-label="অক্ষর বড় করুন" class="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">অ+</button>
                </div>
              </div>
              <button type="button" data-theme-toggle class="w-full flex items-center justify-between text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">
                <span>থিম পরিবর্তন করুন</span>
                <span class="font-medium text-[var(--text-primary)]">হালকা / ডার্ক</span>
              </button>
            </div>

            ${
              toc.length > 0
                ? `
              <nav aria-label="সূচিপত্র" class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/55">
                <h2 class="text-xs font-semibold text-[var(--text-muted)] mb-3">এই প্রবন্ধের সূচিপত্র</h2>
                <ul class="space-y-2 text-sm">
                  ${toc
                    .map(
                      (item) => `
                    <li class="${item.level === 3 ? 'pl-4' : ''}">
                      <a href="#${escapeHtml(item.id)}" data-toc-link class="text-[var(--text-secondary)] hover:text-[var(--accent-text)] leading-snug block transition-colors">
                        ${escapeHtml(item.text)}
                      </a>
                    </li>`,
                    )
                    .join('')}
                </ul>
              </nav>`
                : ''
            }
          </aside>
        </div>
      </div>
    </div>

    <!-- Previous / Next article navigation -->
    <section class="no-print max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-8" aria-label="প্রবন্ধের আগের ও পরের লেখা">
      <nav class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${previousPost ? `
          <a href="/post/${encodeURIComponent(previousPost.slug)}" data-link class="group flex flex-col justify-center min-h-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-5 py-4 hover:border-[var(--accent)] transition-colors">
            <span class="text-[11px] text-[var(--text-muted)] mb-1">← আগের প্রবন্ধ</span>
            <strong class="font-editorial text-sm sm:text-base text-[var(--text-primary)] group-hover:text-[var(--accent-text)] line-clamp-2">${escapeHtml(previousPost.title)}</strong>
          </a>
        ` : `
          <div aria-disabled="true" class="flex flex-col justify-center min-h-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-5 py-4 opacity-50">
            <span class="text-[11px] text-[var(--text-muted)] mb-1">← আগের প্রবন্ধ</span>
            <strong class="text-sm text-[var(--text-muted)]">এখানে আর আগের লেখা নেই</strong>
          </div>
        `}
        ${nextPost ? `
          <a href="/post/${encodeURIComponent(nextPost.slug)}" data-link class="group flex flex-col justify-center min-h-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-5 py-4 sm:text-right hover:border-[var(--accent)] transition-colors">
            <span class="text-[11px] text-[var(--text-muted)] mb-1">পরের প্রবন্ধ →</span>
            <strong class="font-editorial text-sm sm:text-base text-[var(--text-primary)] group-hover:text-[var(--accent-text)] line-clamp-2">${escapeHtml(nextPost.title)}</strong>
          </a>
        ` : `
          <div aria-disabled="true" class="flex flex-col justify-center min-h-20 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-5 py-4 sm:text-right opacity-50">
            <span class="text-[11px] text-[var(--text-muted)] mb-1">পরের প্রবন্ধ →</span>
            <strong class="text-sm text-[var(--text-muted)]">এখানে আর নতুন লেখা নেই</strong>
          </div>
        `}
      </nav>
    </section>

    <!-- Related Articles -->
    ${
      related.length > 0
        ? `
      <section class="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div class="flex items-center justify-between mb-8">
          <h2 class="font-editorial text-2xl font-semibold text-[var(--text-primary)]">সম্পর্কিত প্রবন্ধ</h2>
          ${pillar ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="text-sm font-medium text-[var(--accent-text)] hover:underline">আরও পড়ুন</a>` : ''}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
          ${related.map(renderArticleCard).join('')}
        </div>
      </section>`
        : ''
    }

    <!-- Mobile Floating Liquid Glass Progress & Action Dock -->
    <div class="no-print lg:hidden fixed bottom-4 inset-x-4 z-30 flex justify-center pointer-events-none">
      <div class="pointer-events-auto liquid-reader-badge rounded-full px-3 py-1.5 flex items-center gap-2.5 shadow-lg max-w-full">
        <div class="flex flex-col min-w-0 pr-1.5 border-r border-[var(--border-hairline)]">
          <span id="mobile-time-left" class="text-[11px] font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">${toBnDigits(post.readingMinutes)} মিনিট বাকি</span>
          <div class="h-1 w-20 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden mt-0.5">
            <div id="mobile-progress-fill" class="h-full rounded-full bg-[var(--accent)]" style="width: 0%;"></div>
          </div>
        </div>
        <button type="button" data-rail-share aria-label="শেয়ার" class="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${icons.share('w-4 h-4')}</button>
        <button type="button" data-rail-print aria-label="প্রিন্ট" class="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${icons.printer('w-4 h-4')}</button>
        <button type="button" data-bookmark-toggle="${escapeHtml(post.id)}" aria-label="সংরক্ষণ" class="w-8 h-8 rounded-full inline-flex items-center justify-center ${saved ? 'text-[var(--accent-text)]' : 'text-[var(--text-secondary)]'} cursor-pointer">${saved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}</button>
        <button type="button" data-rail-open-aa aria-label="পড়ার সেটিংস" class="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-primary)] font-editorial font-bold text-xs cursor-pointer">Aa</button>
      </div>
    </div>

    <!-- Print / Save-as-PDF Preview Modal (auto-opens if browser/iframe blocks window.print()) -->
    <div id="article-print-modal" class="hidden no-print fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="print-modal-title">
      <div id="article-print-backdrop" class="absolute inset-0 bg-black/45 backdrop-blur-[2px]"></div>
      <div class="relative w-full max-w-3xl max-h-[88vh] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-2xl flex flex-col overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-surface)]/70 shrink-0">
          <div class="min-w-0">
            <h2 id="print-modal-title" class="text-sm font-semibold text-[var(--text-primary)]">প্রিন্ট / PDF প্রিভিউ</h2>
            <p class="text-xs text-[var(--text-muted)]">এই প্রিভিউ ফ্রেমে সরাসরি প্রিন্ট ডায়ালগ সীমাবদ্ধ থাকলে নিচ থেকে প্রিন্টযোগ্য ফাইল ডাউনলোড করুন।</p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="article-print-download-btn"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              ${icons.printer('w-3.5 h-3.5')}
              <span>প্রিন্টযোগ্য ফাইল ডাউনলোড</span>
            </button>
            <button
              type="button"
              id="article-print-retry-btn"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap"
            >
              <span>প্রিন্ট চেষ্টা করুন</span>
            </button>
            <button
              type="button"
              id="article-print-close-btn"
              aria-label="প্রিভিউ বন্ধ করুন"
              class="w-8 h-8 rounded-full border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] inline-flex items-center justify-center cursor-pointer"
            >
              ${icons.x('w-4 h-4')}
            </button>
          </div>
        </div>
        <div class="p-6 sm:p-8 overflow-y-auto subtle-scroll bg-white text-neutral-900 flex-1 min-h-0">
          <div class="max-w-2xl mx-auto">
            <div class="text-xs text-neutral-600 mb-2">
              ${escapeHtml(settings.siteName)}${pillar ? ` · ${escapeHtml(pillar.nameBn)}` : ''}${topic ? ` · ${escapeHtml(topic.nameBn)}` : ''}
            </div>
            <h1 class="font-editorial text-2xl sm:text-3xl font-bold text-black leading-snug mb-3">${escapeHtml(post.title)}</h1>
            <p class="text-sm text-neutral-700 leading-relaxed mb-4">${escapeHtml(post.summary)}</p>
            <div class="text-xs text-neutral-500 pb-4 mb-6 border-b border-neutral-300 tabular-nums">
              ${escapeHtml(post.authorName)} · প্রকাশ: ${escapeHtml(formatDhakaDate(post.publishedAt))} · আনুমানিক ${toBnDigits(post.readingMinutes)} মিনিট পাঠ
            </div>
            <div class="article-prose text-black" style="color: #000000; max-width: 100%; font-size: 15px;">
              ${safeHtml}
            </div>
          </div>
        </div>
        <div class="px-5 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 text-[11px] text-[var(--text-muted)] shrink-0">
          টিপস: ডাউনলোড করা ফাইলটি ব্রাউজারে খুলে <kbd class="px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-reading)] font-mono text-[10px]">Ctrl+P</kbd> (Mac-এ <kbd class="px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-reading)] font-mono text-[10px]">Cmd+P</kbd>) চাপলেই সরাসরি প্রিন্ট বা PDF হিসেবে সংরক্ষণ করা যাবে।
        </div>
      </div>
    </div>
  `;
}

export function bindArticlePageEvents(slug: string): void {
  const post = getPostBySlug(slug, false);
  if (!post) return;

  const progressBar = document.getElementById('reading-progress-bar');
  const audioStatus = document.getElementById('article-audio-status');
  const articleAudioText = () => (document.querySelector('#article-body-container .article-prose')?.textContent || post.summary).replace(/\s+/g, ' ').trim();
  document.getElementById('article-audio-play')?.addEventListener('click', () => { try { startAudioReading(articleAudioText(), () => { if (audioStatus) audioStatus.textContent = 'শোনা সম্পন্ন হয়েছে।'; }); if (audioStatus) audioStatus.textContent = 'প্রবন্ধটি পড়ে শোনানো হচ্ছে…'; } catch (error) { if (audioStatus) audioStatus.textContent = error instanceof Error ? error.message : 'অডিও চালু করা যায়নি।'; } });
  document.getElementById('article-audio-pause')?.addEventListener('click', () => { pauseAudioReading(); if (audioStatus) audioStatus.textContent = 'অডিও বিরতিতে আছে।'; });
  document.getElementById('article-audio-resume')?.addEventListener('click', () => resumeAudioReading());
  document.getElementById('article-audio-stop')?.addEventListener('click', () => { stopAudioReading(); if (audioStatus) audioStatus.textContent = 'অডিও বন্ধ করা হয়েছে।'; });
  document.getElementById('article-audio-rate')?.addEventListener('change', (event) => setAudioReadingRate(Number((event.target as HTMLSelectElement).value)));
  const audioVoiceSelect = document.getElementById('article-audio-voice') as HTMLSelectElement | null;
  const populateAudioVoices = () => {
    if (!audioVoiceSelect) return;
    const selected = audioVoiceSelect.value;
    const voices = getAudioReadingVoices();
    audioVoiceSelect.innerHTML = '<option value="">স্বয়ংক্রিয় বাংলা ভয়েস</option>' + voices.map((voice) =>
      '<option value="' + escapeHtml(voice.voiceURI) + '">' + escapeHtml(voice.name + ' (' + voice.lang + ')') + '</option>'
    ).join('');
    if (selected && voices.some((voice) => voice.voiceURI === selected)) audioVoiceSelect.value = selected;
  };
  populateAudioVoices();
  if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = populateAudioVoices;
  audioVoiceSelect?.addEventListener('change', () => {
    setAudioReadingVoice(audioVoiceSelect.value);
    if (audioStatus) audioStatus.textContent = 'ভয়েস পছন্দ সংরক্ষণ হয়েছে। নতুন করে চালালে প্রয়োগ হবে।';
  });
  const remainingEl = document.getElementById('remaining-read-time');
  const endMarker = document.getElementById('article-end-marker');
  const bodyEl = document.getElementById('article-body-container');
  const completedBanner = document.getElementById('completed-reading-banner');
  const completedTitle = document.getElementById('completed-title');
  const completedIcon = document.getElementById('completed-icon');

  // rAF-throttled reading progress + remaining-time countdown
  const railFill = document.getElementById('rail-progress-fill');
  const railPct = document.getElementById('rail-progress-pct');
  const railTimeLeft = document.getElementById('rail-time-left');
  const mobileFill = document.getElementById('mobile-progress-fill');
  const mobileTimeLeft = document.getElementById('mobile-time-left');
  const liveReaderEls = document.querySelectorAll<HTMLElement>('[data-live-readers-text]');

  const stopPresence = trackActiveReaders(slug, (count) => {
    const bn = toBnDigits(count);
    liveReaderEls.forEach((el) => {
      el.textContent = el.closest('aside')
        ? `${bn} জন এখন এটি পড়ছেন`
        : `${bn} জন এখন পড়ছেন`;
    });
  });

  let ticking = false;
  const updateProgress = () => {
    ticking = false;
    if (!bodyEl || !progressBar) return;
    const rect = bodyEl.getBoundingClientRect();
    const totalScrollable = Math.max(1, bodyEl.offsetHeight - window.innerHeight * 0.55);
    const passed = Math.max(0, -rect.top + window.innerHeight * 0.15);
    const ratio = Math.min(1, Math.max(0, passed / totalScrollable));
    const pctNum = Math.round(ratio * 100);
    const totalMins = Math.max(1, post.readingMinutes);
    const rem = ratio >= 0.98 ? 0 : Math.ceil(totalMins * (1 - ratio));

    progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    if (railFill) railFill.style.width = `${pctNum}%`;
    if (railPct) railPct.textContent = `${toBnDigits(pctNum)}%`;
    if (mobileFill) mobileFill.style.width = `${pctNum}%`;

    const fullLabel =
      rem > 0
        ? `${toBnDigits(totalMins)} মিনিটের মধ্যে ${toBnDigits(rem)} মিনিট বাকি`
        : 'পাঠ সম্পন্ন হয়েছে';
    const shortLabel = rem > 0 ? `${toBnDigits(rem)} মিনিট বাকি` : 'পাঠ সম্পন্ন';

    if (remainingEl) remainingEl.textContent = fullLabel;
    if (railTimeLeft) railTimeLeft.textContent = fullLabel;
    if (mobileTimeLeft) mobileTimeLeft.textContent = shortLabel;
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateProgress);
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  updateProgress();

  // IntersectionObserver marks article completed when end marker enters view
  let observer: IntersectionObserver | null = null;
  if (endMarker && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          markPostCompleted(post.id);
          completedBanner?.classList.remove('opacity-65');
          completedBanner?.classList.add('opacity-100');
          if (completedTitle) completedTitle.textContent = 'পাঠ সম্পন্ন হয়েছে';
          if (completedIcon) {
            completedIcon.className =
              'w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-[var(--status-success-bg)] text-[var(--status-success)]';
          }
          observer?.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(endMarker);
  }

  // Font-size controls (synced with navbar Aa readerPrefs)
  const sizeVal = document.getElementById('font-size-val');
  const changeFont = (deltaPct: number) => {
    const next = saveReaderPrefs({ sizePct: getReaderPrefs().sizePct + deltaPct });
    if (sizeVal) sizeVal.textContent = `${toBnDigits(next.sizePct)}%`;
  };
  document.getElementById('font-dec')?.addEventListener('click', () => changeFont(-10));
  document.getElementById('font-inc')?.addEventListener('click', () => changeFont(10));

  // Copy Link
  document.getElementById('article-copy-link')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('প্রবন্ধের লিংক কপি হয়েছে।', 'success');
    } catch {
      showToast('লিংক কপি করা যায়নি, ব্রাউজার বার থেকে কপি করুন।', 'error');
    }
  });

  // Share (Web Share API with graceful copy fallback) — wired for header & Liquid Glass rail/mobile buttons
  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, text: post.summary, url: window.location.href });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('শেয়ার করার জন্য লিংক কপি হয়েছে।', 'success');
    } catch {
      showToast('ব্রাউজারে শেয়ার সুবিধা অনুপলব্ধ।', 'error');
    }
  };
  document.getElementById('article-share-btn')?.addEventListener('click', handleShare);
  document.querySelectorAll<HTMLButtonElement>('[data-rail-share]').forEach((btn) => {
    btn.addEventListener('click', handleShare);
  });

  // Aa Reader Settings shortcut from sticky Liquid Glass buttons
  document.querySelectorAll<HTMLButtonElement>('[data-rail-open-aa]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const navReaderBtn = document.getElementById('nav-reader-btn');
      if (navReaderBtn) {
        navReaderBtn.click();
      }
    });
  });

  // Print / Save as PDF (uses native print when supported, opens preview & downloadable HTML fallback inside restricted iframes)
  const printModal = document.getElementById('article-print-modal');
  const printCloseBtn = document.getElementById('article-print-close-btn');
  const printBackdrop = document.getElementById('article-print-backdrop');
  const printRetryBtn = document.getElementById('article-print-retry-btn');
  const printDownloadBtn = document.getElementById('article-print-download-btn');

  const closePrintModal = () => {
    printModal?.classList.add('hidden');
  };
  const openPrintModal = () => {
    printModal?.classList.remove('hidden');
  };

  const triggerNativePrint = (allowFallbackModal: boolean) => {
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });
    try {
      window.print();
    } catch {
      // Sandboxed iframe may block window.print()
    }
    window.setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!beforePrintFired && allowFallbackModal) {
        openPrintModal();
        showToast('প্রিভিউ ফ্রেমে সরাসরি প্রিন্ট সীমাবদ্ধ—প্রিন্ট প্রিভিউ ও ডাউনলোড অপশন খোলা হয়েছে।', 'info');
      } else if (!beforePrintFired) {
        showToast('সরাসরি প্রিন্ট চালু হয়নি—অনুগ্রহ করে প্রিন্টযোগ্য ফাইলটি ডাউনলোড করুন।', 'info');
      }
    }, 250);
  };

  const downloadPrintableHtml = () => {
    const { settings } = getDb();
    const pillar = getPillarById(post.pillarId);
    const topic = getTopicById(post.topicId);
    const safeHtml = sanitizeArticleHtml(post.bodyHtml);
    const metaLine = [
      settings.siteName,
      pillar?.nameBn,
      topic?.nameBn,
    ]
      .filter(Boolean)
      .join(' · ');

    const htmlDoc = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(post.title)} — ${escapeHtml(settings.siteName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600&family=Noto+Serif+Bengali:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Noto Serif Bengali', 'Hind Siliguri', Georgia, serif; color: #111; background: #fff; margin: 0; padding: 32px 20px; line-height: 1.75; }
    .toolbar { max-width: 720px; margin: 0 auto 24px; padding: 12px 16px; border: 1px solid #d4d4d8; border-radius: 10px; background: #f5f5f7; display: flex; justify-content: space-between; align-items: center; gap: 12px; font-family: 'Hind Siliguri', sans-serif; font-size: 13px; }
    .toolbar button { padding: 8px 14px; border: none; border-radius: 8px; background: #1e3a8a; color: #fff; font-weight: 600; cursor: pointer; font-family: inherit; }
    main { max-width: 720px; margin: 0 auto; }
    .kicker { font-family: 'Hind Siliguri', sans-serif; font-size: 12px; color: #555; margin-bottom: 8px; }
    h1 { font-size: 28px; line-height: 1.3; margin: 0 0 12px; }
    .summary { font-size: 16px; color: #333; margin: 0 0 16px; }
    .meta { font-family: 'Hind Siliguri', sans-serif; font-size: 12px; color: #666; padding-bottom: 16px; margin-bottom: 24px; border-bottom: 1px solid #d4d4d8; }
    article h2 { font-size: 21px; margin: 28px 0 10px; line-height: 1.35; }
    article h3 { font-size: 17px; margin: 22px 0 8px; font-family: 'Hind Siliguri', sans-serif; }
    article p { margin: 0 0 14px; font-size: 16px; }
    article ul, article ol { margin: 12px 0 16px 22px; }
    article blockquote { margin: 20px 0; padding: 12px 16px; border-top: 1px solid #bbb; border-bottom: 1px solid #bbb; color: #333; }
    @media print { .toolbar { display: none !important; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>প্রিন্ট বা PDF হিসেবে সংরক্ষণ করতে বাটনে ক্লিক করুন (অথবা Ctrl+P / Cmd+P চাপুন)</span>
    <button type="button" onclick="window.print()">প্রিন্ট / PDF সংরক্ষণ</button>
  </div>
  <main>
    <div class="kicker">${escapeHtml(metaLine)}</div>
    <h1>${escapeHtml(post.title)}</h1>
    <p class="summary">${escapeHtml(post.summary)}</p>
    <div class="meta">${escapeHtml(post.authorName)} · প্রকাশ: ${escapeHtml(formatDhakaDate(post.publishedAt))} · আনুমানিক ${toBnDigits(post.readingMinutes)} মিনিট পাঠ</div>
    <article>${safeHtml}</article>
  </main>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${post.slug || 'article'}-print.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('প্রিন্টযোগ্য ফাইল ডাউনলোড হয়েছে। ব্রাউজারে খুলে প্রিন্ট বা PDF করুন।', 'success');
  };

  document.getElementById('article-print-btn')?.addEventListener('click', () => {
    triggerNativePrint(true);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-rail-print]').forEach((btn) => {
    btn.addEventListener('click', () => triggerNativePrint(true));
  });
  printCloseBtn?.addEventListener('click', closePrintModal);
  printBackdrop?.addEventListener('click', closePrintModal);
  printRetryBtn?.addEventListener('click', () => triggerNativePrint(false));
  printDownloadBtn?.addEventListener('click', downloadPrintableHtml);

  const onPrintModalKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && printModal && !printModal.classList.contains('hidden')) {
      closePrintModal();
    }
  };
  document.addEventListener('keydown', onPrintModalKey);

  // Smooth Table of Contents links (avoid hijacking SPA router)
  document.querySelectorAll<HTMLAnchorElement>('a[data-toc-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = a.getAttribute('href')?.slice(1);
      if (targetId) {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  cleanupArticleListeners = () => {
    stopPresence();
    stopAudioReading();
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('keydown', onPrintModalKey);
    observer?.disconnect();
  };
}
