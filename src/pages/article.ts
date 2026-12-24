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
import { getReaderPrefs, getSignedInReader, saveReaderPrefs } from '../services/readerPrefs';
import { loadComments, postComment, type ArticleComment } from '../services/comments';
import { recordRemotePostView } from '../services/remoteStore';
import { trackActiveReaders } from '../services/presenceTracker';
import { AUDIO_CHARS_PER_SECOND, startAudioReading, stopAudioReading, pauseAudioReading, resumeAudioReading, isAudioReadingPaused, isAudioReadingPlaying, onAudioReadingProgress, seekAudioReading, skipAudioReading, setAudioReadingRate, getAudioReadingVoices, setAudioReadingVoice, ensureAudioVoices, hasBanglaVoice } from '../services/audioReader';
import { renderArticleCard, renderEmptyState, resolveCoverImageUrl, showToast } from '../components/ui';
import { renderAuthorBlock } from '../components/ui';
import { icons } from '../components/icons';
import type { Post } from '../types';
import {
  escapeHtml,
  formatDhakaDate,
  formatViewCount,
  injectTocIds,
  sanitizeArticleHtml,
  toBnDigits,
  updateDocumentMeta,
} from '../utils/format';

let cleanupArticleListeners: (() => void) | null = null;
let authChangeHandler: (() => void) | null = null;

export function disposeArticleListeners(): void {
  if (cleanupArticleListeners) {
    cleanupArticleListeners();
    cleanupArticleListeners = null;
  }
  if (authChangeHandler) {
    document.removeEventListener('porishor:auth-changed', authChangeHandler);
    authChangeHandler = null;
  }
}


/**
 * Editorial cover plate. `full` spans the page grid, `column` sits inside the
 * reading column, so the same markup serves both CMS layout choices.
 */
function renderCoverFigure(post: Post, variant: 'full' | 'column'): string {
  const src = resolveCoverImageUrl(post);
  if (!src) return '';
  const caption = post.coverCaption?.trim() || '';
  const credit = post.coverCredit?.trim() || '';
  return `
    <figure class="article-cover ${variant === 'full' ? 'mb-10' : 'mb-8'}">
      <button
        type="button"
        class="article-cover-frame group"
        data-zoom-src="${escapeHtml(src)}"
        data-zoom-alt="${escapeHtml(post.coverAlt || post.title)}"
        aria-label="ছবিটি বড় করে দেখুন"
      >
        <img
          src="${escapeHtml(src)}"
          alt="${escapeHtml(post.coverAlt || post.title)}"
          referrerpolicy="no-referrer"
          loading="eager"
          decoding="async"
          class="article-cover-img"
          onerror="this.closest('figure').style.display='none';"
        />
        <span class="article-cover-zoom" aria-hidden="true">${icons.search('w-4 h-4')}</span>
      </button>
      ${
        caption || credit
          ? `<figcaption class="article-cover-caption">
              <span class="article-cover-caption-text">${escapeHtml(caption)}</span>
              ${credit ? `<span class="article-cover-credit">ছবি: ${escapeHtml(credit)}</span>` : ''}
            </figcaption>`
          : ''
      }
    </figure>
  `;
}

export function renderArticlePage(slug: string): string {
  disposeArticleListeners();
  const { settings } = getDb();
  const post = getPostBySlug(slug, false);

  if (!post) {
    updateDocumentMeta({
      title: `প্রবন্ধ পাওয়া যায়নি • ${settings.siteName}`,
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
    title: `${post.title} • ${settings.siteName}`,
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

          <!-- Author row: monogram, name, then date and views -->
          <div class="pt-5 pb-5 border-t border-b border-[var(--border-hairline)]">
            <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              ${renderAuthorBlock(post, { showViews: true, showUpdated: Boolean(showUpdated) })}
              <div class="no-print flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  id="article-share-btn"
                  class="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  ${icons.share('w-3.5 h-3.5')}
                  <span>শেয়ার</span>
                </button>
                <button
                  type="button"
                  id="article-print-btn"
                  class="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  ${icons.printer('w-3.5 h-3.5')}
                  <span>প্রিন্ট</span>
                </button>
                <button
                  type="button"
                  data-bookmark-toggle="${escapeHtml(post.id)}"
                  class="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                    saved
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-reading)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]'
                  }"
                >
                  ${saved ? icons.bookmarkFill('w-3.5 h-3.5') : icons.bookmark('w-3.5 h-3.5')}
                  <span>${saved ? 'সংরক্ষিত' : 'সংরক্ষণ'}</span>
                </button>
              </div>
            </div>

            <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[var(--text-muted)] tabular-nums">
              <span>আনুমানিক ${toBnDigits(post.readingMinutes)} মিনিট পাঠ (${toBnDigits(post.wordCount)} শব্দ)</span>
              <span aria-hidden="true" class="no-print">·</span>
              <span id="remaining-read-time" class="no-print text-[var(--accent-text)] font-medium">আর ${toBnDigits(post.readingMinutes)} মিনিট বাকি</span>
              <span
                class="no-print inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full liquid-reader-badge text-[11px] font-medium text-[var(--text-primary)]"
                title="বর্তমানে খোলা ব্রাউজার ট্যাব অনুযায়ী রিয়েলটাইম পাঠক সংখ্যা (মাল্টি-ডিভাইস কাউন্টের জন্য Supabase/Firebase যুক্ত করা যাবে)"
              >
                <span class="pulse-dot" aria-hidden="true"></span>
                <span data-live-readers-text>১ জন এখন পড়ছেন</span>
              </span>
            </div>

          </div>
        </header>

        <!-- Cover Image: full-grid plate unless the editor picked the column layout -->
        ${post.coverLayout === 'column' ? '' : renderCoverFigure(post, 'full')}

        <!-- Three-column reading canvas: margin rail, article body, audio rail -->
        <div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[200px_minmax(0,1fr)_240px] lg:gap-6 xl:grid-cols-[260px_minmax(0,1fr)_320px] xl:gap-10">
          <!-- Left rail: reading progress, live reader count and table of contents -->
          <aside class="no-print order-1 hidden space-y-6 lg:block lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto subtle-scroll lg:pr-1">
            <div>
              <div class="flex items-center justify-between gap-2 text-[11px]">
                <span id="rail-time-left" class="font-medium tabular-nums text-[var(--text-secondary)]">
                  আর ${toBnDigits(post.readingMinutes)} মিনিট বাকি
                </span>
                <span id="rail-progress-pct" class="font-mono tabular-nums font-semibold text-[var(--accent-text)]">০%</span>
              </div>
              <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                <div id="rail-progress-fill" class="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150 ease-out" style="width: 0%;"></div>
              </div>
              <p class="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span class="pulse-dot" aria-hidden="true"></span>
                <span data-live-readers-text>১ জন এখন এটি পড়ছেন</span>
              </p>
            </div>
            ${
              toc.length > 0
                ? `
              <nav aria-label="সূচিপত্র">
                <h2 class="mb-2 text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">সূচিপত্র</h2>
                <ul class="space-y-2 border-l border-[var(--border-hairline)] pl-3 text-[13px]">
                  ${toc
                    .map(
                      (item) => `
                    <li class="${item.level === 3 ? 'pl-3' : ''}">
                      <a href="#${escapeHtml(item.id)}" data-toc-link class="block leading-snug text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-text)]">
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

          <article id="article-body-container" class="order-3 min-w-0 lg:order-2">
            ${post.coverLayout === 'column' ? renderCoverFigure(post, 'column') : ''}
            ${
              toc.length > 0
                ? `
            <details class="mobile-toc no-print lg:hidden mb-6" data-mobile-toc>
              <summary class="mobile-toc-summary">
                <span>সূচিপত্র</span>
                <span class="mobile-toc-meta">${toBnDigits(toc.length)}টি শিরোনাম</span>
              </summary>
              <ul class="mobile-toc-list">
                ${toc
                  .map(
                    (item) => `<li class="${item.level === 3 ? 'pl-3' : ''}"><a href="#${escapeHtml(item.id)}" data-toc-link>${escapeHtml(item.text)}</a></li>`,
                  )
                  .join('')}
              </ul>
            </details>`
                : ''
            }
            <div class="article-prose" lang="bn">
              ${bodyWithIds}
            </div>

            ${
              (post.tags || []).length > 0
                ? `<div class="article-tags no-print mt-8">
                    <span class="article-tags-label">ট্যাগ</span>
                    ${(post.tags || []).map((tag) => `<a href="/search?q=${encodeURIComponent(tag)}" data-link class="article-tag">${escapeHtml(tag)}</a>`).join('')}
                  </div>`
                : ''
            }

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

          

          <!-- Right rail: listen card and article actions, sticky on desktop -->
          <aside class="no-print order-2 hidden space-y-4 lg:block lg:order-3 lg:sticky lg:top-24">
            <!-- Podcast-style vertical audio card (rail) -->
            <section
                id="article-audio-card"
                class="no-print w-full max-w-[360px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5 shadow-[0_16px_40px_-28px_rgba(15,23,42,0.45)]"
                aria-label="প্রবন্ধটি শুনুন"
            >
                <div class="flex items-start gap-3">
                  <img
                    src="${escapeHtml(resolveCoverImageUrl(post))}"
                    alt=""
                    referrerpolicy="no-referrer"
                    class="h-11 w-11 shrink-0 rounded-xl object-cover border border-[var(--border-hairline)]"
                    onerror="this.style.display='none';"
                  />
                  <div class="min-w-0">
                    <div class="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[var(--accent-text)]">
                      <span class="pulse-dot" aria-hidden="true"></span>
                      <span id="article-audio-badge">শোনার জন্য প্রস্তুত</span>
                    </div>
                    <h2 class="mt-0.5 text-[12.5px] font-semibold leading-snug text-[var(--text-primary)] line-clamp-2">
                      ${escapeHtml(post.title)}
                    </h2>
                  </div>
                </div>

                <div class="mt-4">
                  <input
                    type="range"
                    min="0"
                    max="1000"
                    step="1"
                    value="0"
                    id="article-audio-seek"
                    aria-label="অডিও অগ্রগতি"
                    class="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent)]"
                  />
                  <div class="mt-1.5 flex items-center justify-between text-[10.5px] tabular-nums text-[var(--text-muted)]">
                    <span id="article-audio-elapsed">০:০০</span>
                    <span id="article-audio-duration">০:০০</span>
                  </div>
                </div>

                <div class="mt-3 flex items-center justify-center gap-6">
                  <button
                    type="button"
                    id="article-audio-back15"
                    aria-label="১৫ সেকেন্ড পেছনে"
                    title="১৫ সেকেন্ড পেছনে"
                    class="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--border-hairline)] px-2.5 text-[10.5px] font-semibold tabular-nums text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    ${icons.rotateBack('w-4 h-4')}<span>১৫</span>
                  </button>
                  <button
                    type="button"
                    id="article-audio-play"
                    aria-label="শোনা শুরু করুন"
                    class="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-[0_8px_20px_-8px_rgba(27,94,58,0.7)] transition-transform hover:scale-[1.04] cursor-pointer"
                  >
                    ${icons.play('w-6 h-6')}
                  </button>
                  <button
                    type="button"
                    id="article-audio-forward15"
                    aria-label="১৫ সেকেন্ড সামনে"
                    title="১৫ সেকেন্ড সামনে"
                    class="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--border-hairline)] px-2.5 text-[10.5px] font-semibold tabular-nums text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>১৫</span>${icons.rotateForward('w-4 h-4')}
                  </button>
                </div>

                <div class="mt-4">
                  <div class="mb-1.5 text-[10.5px] font-semibold tracking-wide text-[var(--text-muted)]">গতি</div>
                  <div class="grid grid-cols-4 gap-1 rounded-xl border border-[var(--border-hairline)] bg-black/[0.03] p-1 dark:bg-white/[0.04]">
                    ${[1, 1.25, 1.5, 2]
                      .map(
                        (r) => `
                      <button
                        type="button"
                        data-audio-rate="${r}"
                        aria-pressed="${r === 1 ? 'true' : 'false'}"
                        class="rounded-[9px] py-1.5 text-[11px] transition-colors cursor-pointer ${
                          r === 1
                            ? 'bg-[var(--bg-canvas)] font-semibold text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover:bg-black/[0.04] dark:hover:bg-white/10'
                        }"
                      >
                        ${r === 1 ? '১x' : r === 2 ? '২x' : toBnDigits(r) + 'x'}
                      </button>`,
                      )
                      .join('')}
                  </div>
                </div>

                <div class="mt-3">
                  <div class="mb-1.5 text-[10.5px] font-semibold tracking-wide text-[var(--text-muted)]">স্লিপ টাইমার</div>
                  <div class="grid grid-cols-3 gap-1">
                    ${[
                      { id: '15', label: '১৫ মিনিট' },
                      { id: '30', label: '৩০ মিনিট' },
                      { id: 'end', label: 'প্রবন্ধ শেষে' },
                    ]
                      .map(
                        (opt) => `
                      <button
                        type="button"
                        data-audio-sleep="${opt.id}"
                        aria-pressed="false"
                        class="rounded-lg border border-[var(--border-hairline)] px-1 py-1.5 text-[10.5px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        ${opt.label}
                      </button>`,
                      )
                      .join('')}
                  </div>
                </div>

                <label class="mt-3 flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                  <span>ভয়েস</span>
                  <select id="article-audio-voice" class="max-w-[190px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 text-[10.5px] text-[var(--text-secondary)]">
                    <option value="">স্বয়ংক্রিয় বাংলা ভয়েস</option>
                  </select>
                </label>

                <p id="article-audio-status" class="mt-2 text-[10.5px] leading-relaxed text-[var(--text-muted)]" aria-live="polite">
                  শোনার জন্য Play চাপুন।
                </p>
            </section>
            <div class="flex items-center gap-2 pt-1">
              <button type="button" data-rail-share aria-label="প্রবন্ধ শেয়ার করুন" title="শেয়ার" class="liquid-fab">
                ${icons.share('w-4 h-4')}
              </button>
              <button type="button" data-rail-print aria-label="প্রিন্ট বা PDF সংরক্ষণ" title="প্রিন্ট / PDF" class="liquid-fab">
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
              <button type="button" data-rail-open-aa aria-label="পড়ার ফন্ট ও থিম সেটিংস" title="পড়ার সেটিংস (Aa)" class="liquid-fab font-editorial text-sm font-bold">
                Aa
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>

    <!-- Mobile sticky mini player mirrors the rail audio card -->
    <div id="article-audio-mini" class="no-print lg:hidden hidden" aria-label="অডিও মিনি প্লেয়ার">
      <div class="mini-player">
        <button type="button" id="mini-audio-toggle" class="mini-player-toggle" aria-label="শোনা শুরু করুন">
          ${icons.play('w-4 h-4')}
        </button>
        <div class="mini-player-body">
          <div class="mini-player-meta">
            <span class="mini-player-title">শুনুন</span>
            <span id="mini-audio-time" class="mini-player-time">০:০০ / ০:০০</span>
          </div>
          <input
            type="range"
            min="0"
            max="1000"
            step="1"
            value="0"
            id="mini-audio-seek"
            aria-label="অডিও অগ্রগতি"
            class="mini-player-seek"
          />
        </div>
        <button type="button" id="mini-audio-close" class="mini-player-close" aria-label="মিনি প্লেয়ার বন্ধ করুন">×</button>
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

    <!-- Reader comments -->
    <section class="no-print max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-10" aria-labelledby="comments-title">
      <div class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 sm:p-6">
        <div class="flex items-baseline justify-between gap-3">
          <h2 id="comments-title" class="font-editorial text-lg font-semibold text-[var(--text-primary)]">মন্তব্য</h2>
          <span data-comments-count class="text-[11.5px] text-[var(--text-muted)]"></span>
        </div>
        <div id="comments-list" data-comments-post="${escapeHtml(post.id)}" class="mt-4 space-y-3" aria-live="polite">
          <p class="text-[12.5px] text-[var(--text-muted)]">মন্তব্য লোড হচ্ছে…</p>
        </div>
        <form id="comment-form" class="mt-5 border-t border-[var(--border-hairline)] pt-4" novalidate>
          <label for="comment-body" class="block text-[11.5px] font-medium text-[var(--text-muted)]">আপনার মন্তব্য</label>
          <textarea id="comment-body" name="body" rows="3" maxlength="2000"
            placeholder="লেখাটি নিয়ে আপনার মত লিখুন…"
            class="mt-1.5 w-full resize-y rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-[13.5px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"></textarea>
          <div class="mt-2.5 flex items-center justify-between gap-3">
            <p id="comment-status" role="status" aria-live="polite" class="text-[11.5px] font-medium text-[var(--text-muted)]"></p>
            <button type="submit" class="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-5 text-[12.5px] font-semibold text-[var(--bg-canvas)] cursor-pointer disabled:opacity-70">
              মন্তব্য পাঠান
            </button>
          </div>
        </form>
      </div>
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
    <div id="article-mobile-dock" class="no-print lg:hidden fixed bottom-4 inset-x-4 z-30 flex justify-center pointer-events-none">
      <div class="pointer-events-auto liquid-reader-badge rounded-full px-3 py-1.5 flex items-center gap-2.5 shadow-lg max-w-full">
        <div class="flex flex-col min-w-0 pr-1.5 border-r border-[var(--border-hairline)]">
          <span id="mobile-time-left" class="text-[11px] font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">${toBnDigits(post.readingMinutes)} মিনিট বাকি</span>
          <div class="h-1 w-20 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden mt-0.5">
            <div id="mobile-progress-fill" class="h-full rounded-full bg-[var(--accent)]" style="width: 0%;"></div>
          </div>
        </div>
        <button type="button" id="mobile-audio-start" aria-label="প্রবন্ধটি শুনুন" class="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--accent-text)] cursor-pointer">${icons.play('w-4 h-4')}</button>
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

  // Counts the open in Supabase and repaints the label with the stored total.
  void recordRemotePostView(post.id).then((total) => {
    if (total === null) return;
    document.querySelectorAll<HTMLElement>(`[data-post-views="${post.id}"]`).forEach((el) => {
      el.textContent = formatViewCount(total);
    });
  });

  bindCommentSection(post.id);

  const audioStatus = document.getElementById('article-audio-status');
  const audioBadge = document.getElementById('article-audio-badge');
  const audioPlayBtn = document.getElementById('article-audio-play') as HTMLButtonElement | null;
  const audioSeek = document.getElementById('article-audio-seek') as HTMLInputElement | null;
  const audioElapsed = document.getElementById('article-audio-elapsed');
  const audioDuration = document.getElementById('article-audio-duration');
  const miniBar = document.getElementById('article-audio-mini');
  const miniToggle = document.getElementById('mini-audio-toggle') as HTMLButtonElement | null;
  const miniSeek = document.getElementById('mini-audio-seek') as HTMLInputElement | null;
  const miniTime = document.getElementById('mini-audio-time');
  const miniClose = document.getElementById('mini-audio-close');
  const showMiniBar = () => miniBar?.classList.remove('hidden');
  const articleAudioText = () => (document.querySelector('#article-body-container .article-prose')?.textContent || post.summary).replace(/\s+/g, ' ').trim();
  const clock = (totalSeconds: number) => {
    const safe = Math.max(0, Math.round(totalSeconds));
    return `${toBnDigits(Math.floor(safe / 60))}:${toBnDigits(String(safe % 60).padStart(2, '0'))}`;
  };
  const setAudioUi = (playing: boolean, paused: boolean, finished = false) => {
    if (audioBadge) {
      audioBadge.textContent = finished ? 'শোনা শেষ' : playing ? (paused ? 'বিরতিতে আছে' : 'চলছে…') : 'শোনার জন্য প্রস্তুত';
    }
    if (audioPlayBtn) {
      audioPlayBtn.innerHTML = playing && !paused ? icons.pause('w-6 h-6') : icons.play('w-6 h-6');
      audioPlayBtn.setAttribute('aria-label', playing && !paused ? 'বিরতি দিন' : 'শোনা শুরু করুন');
    }
  };
  let sleepTimer: number | undefined;
  const clearSleepTimer = () => {
    if (sleepTimer) window.clearTimeout(sleepTimer);
    sleepTimer = undefined;
    document.querySelectorAll<HTMLButtonElement>('[data-audio-sleep]').forEach((btn) => {
      btn.setAttribute('aria-pressed', 'false');
      btn.classList.remove('border-[var(--accent)]', 'bg-[var(--accent-soft)]', 'font-semibold', 'text-[var(--accent-text)]');
    });
  };
  let statusOverride = '';
  const setStatus = (message: string) => {
    statusOverride = message;
    if (audioStatus) audioStatus.textContent = message;
  };
  onAudioReadingProgress((state) => {
    if (audioSeek && document.activeElement !== audioSeek) audioSeek.value = String(Math.round(state.ratio * 1000));
    if (audioElapsed) audioElapsed.textContent = clock(state.elapsedSec);
    if (audioDuration) audioDuration.textContent = clock(state.durationSec);
    if (miniSeek && document.activeElement !== miniSeek) miniSeek.value = String(Math.round(state.ratio * 1000));
    if (miniTime) miniTime.textContent = `${clock(state.elapsedSec)} / ${clock(state.durationSec)}`;
    if (miniToggle) {
      miniToggle.innerHTML = state.playing && !state.paused ? icons.pause('w-4 h-4') : icons.play('w-4 h-4');
      miniToggle.setAttribute('aria-label', state.playing && !state.paused ? 'বিরতি দিন' : 'শোনা শুরু করুন');
    }
    if (state.playing) miniBar?.classList.remove('hidden');
    setAudioUi(state.playing, state.paused, state.finished);
    if (state.notice) setStatus(state.notice);
    if (state.finished) {
      clearSleepTimer();
      if (!state.notice) setStatus('শোনা সম্পন্ন হয়েছে।');
    }
  });

  if (audioDuration) audioDuration.textContent = clock(articleAudioText().length / AUDIO_CHARS_PER_SECOND);

  const highlightSpeed = (value: number) => {
    document.querySelectorAll<HTMLButtonElement>('[data-audio-rate]').forEach((btn) => {
      const active = Number(btn.dataset.audioRate) === value;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('bg-[var(--bg-canvas)]', active);
      btn.classList.toggle('font-semibold', active);
      btn.classList.toggle('shadow-sm', active);
      btn.classList.toggle('ring-1', active);
      btn.classList.toggle('ring-[var(--accent)]', active);
      btn.classList.toggle('text-[var(--text-primary)]', active);
      btn.classList.toggle('text-[var(--text-secondary)]', !active);
    });
  };

  const toggleAudioPlayback = () => {
    if (isAudioReadingPlaying()) {
      if (isAudioReadingPaused()) {
        resumeAudioReading();
        setStatus('আবার চালু হয়েছে।');
        setAudioUi(true, false);
      } else {
        pauseAudioReading();
        setStatus('বিরতিতে আছে।');
        setAudioUi(true, true);
      }
      return;
    }
    try {
      startAudioReading(articleAudioText(), () => {
        clearSleepTimer();
      });
      if (!statusOverride) {
        setStatus(
          hasBanglaVoice()
            ? 'প্রবন্ধটি পড়ে শোনানো হচ্ছে…'
            : 'বাংলা ভয়েস পাওয়া যায়নি — ডিফল্ট ভয়েসে পড়া হচ্ছে। ভয়েস তালিকা থেকে বাংলা ভয়েস বেছে নিতে পারেন।',
        );
      }
      setAudioUi(true, false);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'অডিও চালু করা যায়নি।');
    }
  };
  audioPlayBtn?.addEventListener('click', toggleAudioPlayback);

  document.getElementById('mobile-audio-start')?.addEventListener('click', () => {
    showMiniBar();
    toggleAudioPlayback();
  });
  miniToggle?.addEventListener('click', () => {
    showMiniBar();
    toggleAudioPlayback();
  });
  miniSeek?.addEventListener('input', () => {
    seekAudioReading(Number(miniSeek.value) / 1000);
  });
  miniClose?.addEventListener('click', () => {
    pauseAudioReading();
    miniBar?.classList.add('hidden');
  });

  document.getElementById('article-audio-back15')?.addEventListener('click', () => {
    skipAudioReading(-15);
    if (audioStatus) audioStatus.textContent = '১৫ সেকেন্ড পেছনে গেছে।';
  });
  document.getElementById('article-audio-forward15')?.addEventListener('click', () => {
    skipAudioReading(15);
    if (audioStatus) audioStatus.textContent = '১৫ সেকেন্ড সামনে গেছে।';
  });
  audioSeek?.addEventListener('input', () => {
    seekAudioReading(Number(audioSeek.value) / 1000);
  });


  document.querySelectorAll<HTMLButtonElement>('[data-audio-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = Number(btn.dataset.audioRate);
      setAudioReadingRate(value);
      highlightSpeed(value);
      setStatus(`গতি ${btn.textContent?.trim()} করা হয়েছে।`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-audio-sleep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.audioSleep || '';
      clearSleepTimer();
      if (mode === 'end') {
        if (audioStatus) audioStatus.textContent = 'প্রবন্ধ শেষ হলেই থেমে যাবে।';
        return;
      }
      const minutes = Number(mode);
      btn.setAttribute('aria-pressed', 'true');
      btn.classList.add('border-[var(--accent)]', 'bg-[var(--accent-soft)]', 'font-semibold', 'text-[var(--accent-text)]');
      sleepTimer = window.setTimeout(() => {
        pauseAudioReading();
        setAudioUi(true, true);
        if (audioStatus) audioStatus.textContent = `স্লিপ টাইমার: ${toBnDigits(minutes)} মিনিট শেষ, পড়া বিরতিতে আছে।`;
        clearSleepTimer();
      }, minutes * 60 * 1000);
      if (audioStatus) audioStatus.textContent = `স্লিপ টাইমার ${toBnDigits(minutes)} মিনিটে সেট হয়েছে।`;
    });
  });

  const audioVoiceSelect = document.getElementById('article-audio-voice') as HTMLSelectElement | null;
  const populateAudioVoices = () => {
    if (!audioVoiceSelect) return;
    const selected = audioVoiceSelect.value;
    const voices = getAudioReadingVoices();
    const automaticLabel = voices.some((voice) => /^bn([-_]|$)/i.test(voice.lang))
      ? 'স্বয়ংক্রিয় বাংলা ভয়েস'
      : 'স্বয়ংক্রিয় ভয়েস (বাংলা ভয়েস নেই)';
    audioVoiceSelect.innerHTML =
      '<option value="">' + automaticLabel + '</option>' +
      voices
        .map((voice) => '<option value="' + escapeHtml(voice.voiceURI) + '">' + escapeHtml(voice.name + ' (' + voice.lang + ')') + '</option>')
        .join('');
    if (selected && voices.some((voice) => voice.voiceURI === selected)) audioVoiceSelect.value = selected;
    if (!voices.length && audioStatus && !statusOverride) {
      audioStatus.textContent = 'এই ব্রাউজারে কোনো ভয়েস পাওয়া যায়নি। সিস্টেমে বাংলা ভয়েস ইনস্টল করে পেজ রিলোড করুন।';
    } else if (voices.length && !hasBanglaVoice() && audioStatus && !statusOverride) {
      audioStatus.textContent = 'এই ডিভাইসে বাংলা ভয়েস নেই — ডিফল্ট ভয়েসে পড়া হবে। ভালো উচ্চারণের জন্য বাংলা ভয়েস ইনস্টল করুন।';
    }
  };
  populateAudioVoices();
  void ensureAudioVoices().then(() => populateAudioVoices());
  if ('speechSynthesis' in window) {
    window.speechSynthesis.addEventListener('voiceschanged', populateAudioVoices);
  }
  audioVoiceSelect?.addEventListener('change', () => {
    setAudioReadingVoice(audioVoiceSelect.value);
    const chosen = getAudioReadingVoices().find((voice) => voice.voiceURI === audioVoiceSelect.value);
    setStatus(
      chosen
        ? `ভয়েস বদলানো হয়েছে: ${chosen.name} (${chosen.lang})। নতুন করে চালালে প্রযোজ্য হবে।`
        : 'স্বয়ংক্রিয় ভয়েস বেছে নেওয়া হয়েছে।',
    );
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
    if (!bodyEl) return;
    const rect = bodyEl.getBoundingClientRect();
    const totalScrollable = Math.max(1, bodyEl.offsetHeight - window.innerHeight * 0.55);
    const passed = Math.max(0, -rect.top + window.innerHeight * 0.15);
    const ratio = Math.min(1, Math.max(0, passed / totalScrollable));
    const pctNum = Math.round(ratio * 100);
    const totalMins = Math.max(1, post.readingMinutes);
    const rem = ratio >= 0.98 ? 0 : Math.ceil(totalMins * (1 - ratio));

    if (railFill) railFill.style.width = `${pctNum}%`;
    if (railPct) railPct.textContent = `${toBnDigits(pctNum)}%`;
    if (mobileFill) mobileFill.style.width = `${pctNum}%`;

    const fullLabel =
      rem > 0
        ? `আর ${toBnDigits(rem)} মিনিট বাকি`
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
  <title>${escapeHtml(post.title)} • ${escapeHtml(settings.siteName)}</title>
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


function renderCommentRow(comment: ArticleComment, canDelete: boolean): string {
  return `
    <article class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-3">
      <div class="flex items-center gap-2">
        <span class="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent-text)]">${escapeHtml(comment.authorName.slice(0, 1))}</span>
        <span class="text-[12px] font-semibold text-[var(--text-primary)]">${escapeHtml(comment.authorName)}</span>
        <time class="text-[10.5px] text-[var(--text-muted)]" datetime="${escapeHtml(comment.createdAt)}">${escapeHtml(formatDhakaDate(comment.createdAt))}</time>
        ${
          canDelete
            ? `<button type="button" data-delete-comment="${escapeHtml(comment.id)}" class="ml-auto text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer">মুছুন</button>`
            : ''
        }
      </div>
      <p class="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--text-primary)]">${escapeHtml(comment.body)}</p>
    </article>`;
}

function bindCommentSection(postId: string): void {
  const host = document.getElementById('comments-list');
  const form = document.getElementById('comment-form') as HTMLFormElement | null;
  const textarea = document.getElementById('comment-body') as HTMLTextAreaElement | null;
  const statusEl = document.getElementById('comment-status');
  const counter = document.querySelector<HTMLElement>('[data-comments-count]');
  const paint = (comments: ArticleComment[], ready: boolean) => {
    if (!host) return;
    if (!ready) {
      host.innerHTML = `<p class="text-[12.5px] text-[var(--text-muted)]">মন্তব্য সিস্টেম এখনো চালু হয়নি।</p>`;
      if (counter) counter.textContent = '';
      if (form) form.classList.add('hidden');
      return;
    }
    if (!comments.length) {
      host.innerHTML = `<p class="text-[12.5px] text-[var(--text-muted)]">এখনো কোনো মন্তব্য নেই — প্রথম মন্তব্যটি আপনিই করুন।</p>`;
    } else {
      host.innerHTML = comments.map((comment) => renderCommentRow(comment, Boolean(getSignedInReader()))).join('');
      host.querySelectorAll<HTMLElement>('[data-delete-comment]').forEach((button) => {
        button.addEventListener('click', async () => {
          const id = button.dataset.deleteComment;
          if (!id) return;
          button.setAttribute('disabled', 'true');
          try {
            const { deleteComment } = await import('../services/comments');
            await deleteComment(id);
            button.closest('article')?.remove();
            showToast('মন্তব্য মুছে ফেলা হয়েছে।', 'success');
          } catch (error) {
            button.removeAttribute('disabled');
            showToast(error instanceof Error ? error.message : 'মুছে ফেলা যায়নি।', 'error');
          }
        });
      });
    }
    if (counter) {
      counter.textContent = comments.length ? `${toBnDigits(comments.length)}টি মন্তব্য` : '';
    }
  };

  void loadComments(postId)
    .then((result) => paint(result.comments, result.ready))
    .catch(() => {
      if (host) host.innerHTML = `<p class="text-[12.5px] text-[var(--text-muted)]">মন্তব্য লোড করা যায়নি।</p>`;
    });

  const syncComposer = () => {
    const signedIn = Boolean(getSignedInReader());
    if (statusEl) {
      statusEl.className = 'text-[11.5px] font-medium text-[var(--text-muted)]';
      statusEl.textContent = signedIn ? '' : 'মন্তব্য লিখতে সাইন-ইন করুন।';
    }
    textarea?.setAttribute('placeholder', signedIn ? 'আপনার মতামত লিখুন…' : 'মন্তব্য লিখতে আগে সাইন-ইন করুন…');
  };
  syncComposer();
  // The header popover signs readers in without a page reload, so follow it here.
  if (authChangeHandler) document.removeEventListener('porishor:auth-changed', authChangeHandler);
  authChangeHandler = syncComposer;
  document.addEventListener('porishor:auth-changed', authChangeHandler);

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!getSignedInReader()) {
      if (statusEl) {
        statusEl.className = 'text-[11.5px] font-medium text-[var(--status-error)]';
        statusEl.textContent = 'মন্তব্য করতে আগে সাইন-ইন করুন।';
      }
      return;
    }
    const body = (textarea?.value || '').trim();
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (body.length < 2) {
      if (statusEl) {
        statusEl.className = 'text-[11.5px] font-medium text-[var(--status-error)]';
        statusEl.textContent = 'অন্তত ২ অক্ষরের মন্তব্য লিখুন।';
      }
      textarea?.focus();
      return;
    }
    if (submit) { submit.disabled = true; submit.textContent = 'পাঠানো হচ্ছে…'; }
    if (statusEl) {
      statusEl.className = 'text-[11.5px] font-medium text-[var(--text-muted)]';
      statusEl.textContent = '';
    }
    try {
      const result = await postComment(postId, body);
      if (textarea) textarea.value = '';
      if (result.comment) {
        const current = Array.from(host?.querySelectorAll('article') || []);
        const empty = host?.querySelector('p');
        if (empty) empty.remove();
        host?.insertAdjacentHTML('beforeend', renderCommentRow(result.comment, true));
        void current;
      }
      if (statusEl) {
        statusEl.className = 'text-[11.5px] font-medium text-[var(--status-success)]';
        statusEl.textContent = result.pending ? 'মন্তব্য পর্যালোচনার অপেক্ষায় আছে।' : 'মন্তব্য প্রকাশিত হয়েছে।';
      }
      showToast(result.pending ? 'মন্তব্য অনুমোদনের অপেক্ষায় আছে।' : 'মন্তব্য যোগ হয়েছে।', 'success');
    } catch (error) {
      if (statusEl) {
        statusEl.className = 'text-[11.5px] font-medium text-[var(--status-error)]';
        statusEl.textContent = error instanceof Error ? error.message : 'মন্তব্য পাঠানো যায়নি।';
      }
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = 'মন্তব্য পাঠান'; }
    }
  });
}
