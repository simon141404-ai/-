import type { Post } from '../types';
import { getPillarById, getTopicById, isBookmarked } from '../services/dataStore';
import { EDITORIAL_IMAGES } from '../assets/editorialImages';
import { escapeHtml, formatDhakaDate, formatViewCount, toBnDigits } from '../utils/format';
import { icons } from './icons';

const PILLAR_COVER: Record<string, string> = {
  'education-skills-career': EDITORIAL_IMAGES.scienceDesk,
  'news-politics-analysis': EDITORIAL_IMAGES.scienceDesk,
  'society-people-governance': EDITORIAL_IMAGES.heroLibrary,
  'earth-nature-environment': EDITORIAL_IMAGES.riverDelta,
  'science-tech-digital-tools': EDITORIAL_IMAGES.scienceDesk,
  'health-wellness-lifestyle': EDITORIAL_IMAGES.wellnessStillLife,
  'business-economy-personal-finance': EDITORIAL_IMAGES.scienceDesk,
  'culture-history-heritage': EDITORIAL_IMAGES.terracottaHeritage,
  'arts-literature-sports-entertainment': EDITORIAL_IMAGES.terracottaHeritage,
  'travel-place-housing': EDITORIAL_IMAGES.riverDelta,
  'guides-reviews-comparisons': EDITORIAL_IMAGES.heroLibrary,
  'community-events-platform': EDITORIAL_IMAGES.heroLibrary,
};

/** Uploaded cover when the editor set one, otherwise the pillar's bundled editorial photograph. */
export function resolveCoverImageUrl(post: Post): string {
  if (post.coverImageUrl) return post.coverImageUrl;
  const pillar = getPillarById(post.pillarId);
  return (pillar && PILLAR_COVER[pillar.slug]) || EDITORIAL_IMAGES.heroLibrary;
}

/** Circular monogram standing in for an author portrait. */
export function renderAuthorAvatar(name: string, sizeClass = 'w-10 h-10 text-sm'): string {
  const initial = Array.from(name.trim())[0] || 'প';
  return `<span class="${sizeClass} shrink-0 rounded-full bg-[#dce3de] text-[#1f2937] font-semibold inline-flex items-center justify-center dark:bg-white/10 dark:text-[var(--text-primary)]" aria-hidden="true">${escapeHtml(initial)}</span>`;
}

/** Author identity block: avatar, name, then date and view count on a muted second line. */
export function renderAuthorBlock(post: Post, options: { showViews?: boolean; showUpdated?: boolean } = {}): string {
  const { showViews = true, showUpdated = false } = options;
  const views = `<span data-post-views="${escapeHtml(post.id)}">${formatViewCount(post.totalViews)}</span>`;
  const meta = [
    escapeHtml(formatDhakaDate(post.publishedAt)),
    showViews ? views : '',
    showUpdated ? escapeHtml(`হালনাগাদ: ${formatDhakaDate(post.updatedAt)}`) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return `
    <div class="flex items-center gap-3 min-w-0">
      ${renderAuthorAvatar(post.authorName)}
      <div class="min-w-0">
        <a href="/writer/${encodeURIComponent(post.authorName)}" data-link class="block text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] truncate">${escapeHtml(post.authorName)}</a>
        <div class="text-xs text-[var(--text-muted)] tabular-nums truncate">${meta}</div>
      </div>
    </div>`;
}

/** Pill pair shared by cards and article headers: solid read action plus outlined save toggle. */
export function renderReadSavePills(post: Post, readHref = `/post/${post.slug}`, readLabel = 'পড়ুন'): string {
  const saved = isBookmarked(post.id);
  return `
    <div class="no-print flex flex-wrap items-center gap-3">
      <a href="${escapeHtml(readHref)}" data-link class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap">
        ${icons.bookOpen('w-4 h-4')}
        <span>${readLabel}</span>
      </a>
      <button
        type="button"
        data-bookmark-toggle="${escapeHtml(post.id)}"
        class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-reading)] text-[var(--text-primary)] text-sm font-medium hover:bg-[var(--bg-surface)] transition-colors whitespace-nowrap cursor-pointer"
      >
        ${saved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}
        <span>${saved ? 'সংরক্ষিত' : 'সংরক্ষণ'}</span>
      </button>
    </div>`;
}

/** Quiet unboxed metadata line using typographic separators (no pills) */
export function renderPostMeta(post: Post, includeViews = false): string {
  const pillar = getPillarById(post.pillarId);
  const parts = [
    pillar
      ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="hover:text-[var(--accent-text)] transition-colors">${escapeHtml(pillar.nameBn)}</a>`
      : '',
    `<span class="tabular-nums">${escapeHtml(formatDhakaDate(post.publishedAt))}</span>`,
    `<span class="tabular-nums">প্রায় ${toBnDigits(post.readingMinutes)} মিনিট পাঠ</span>`,
  ].filter(Boolean);

  if (includeViews) {
    parts.push(`<span class="tabular-nums">${formatViewCount(post.totalViews)}</span>`);
  }

  return `<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">${parts.join(
    '<span aria-hidden="true">·</span>',
  )}</div>`;
}

/**
 * Resilient Cover Visual:
 * Renders real photography when present, or a refined typographic archival plate
 * using subtle geometric SVG lines and the pillar numeral — never a broken image frame.
 */
export function renderCoverVisual(post: Post, aspectClass = 'aspect-[4/3]', isHero = false): string {
  const pillar = getPillarById(post.pillarId);
  const topic = getTopicById(post.topicId);
  const plateIndex = pillar ? String(pillar.sortOrder).padStart(2, '0') : '০১';
  const tone = pillar?.tone || '#ebe7de';

  const fallbackPlate = `
    <div class="editorial-plate w-full h-full p-6 ${isHero ? 'md:p-8' : 'p-5'} bg-[var(--bg-surface)] text-[var(--text-primary)]" style="background-image: radial-gradient(circle at 85% 15%, var(--accent-soft), transparent 58%);" data-plate-tone="${escapeHtml(tone)}">
      <div class="flex items-start justify-between border-b border-[var(--border-hairline)] pb-3">
        <span class="text-xs font-medium tracking-normal text-[var(--text-muted)]">${escapeHtml(pillar?.nameBn || 'প্রবন্ধ')}</span>
        <span class="font-mono text-xs tabular-nums text-[var(--text-muted)]">${toBnDigits(plateIndex)}</span>
      </div>
      <div class="py-4">
        <div class="text-xs text-[var(--accent-text)] mb-1.5">${escapeHtml(topic?.nameBn || '')}</div>
        <div class="font-editorial ${isHero ? 'text-2xl md:text-3xl' : 'text-lg'} font-semibold leading-snug line-clamp-3 text-[var(--text-primary)]">
          ${escapeHtml(post.title)}
        </div>
      </div>
      <div class="flex items-center justify-between pt-3 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
        <span>${escapeHtml(post.authorName)}</span>
        <svg class="w-14 h-4 opacity-45" viewBox="0 0 64 16" fill="none" aria-hidden="true">
          <line x1="0" y1="8" x2="46" y2="8" stroke="currentColor" stroke-width="1"/>
          <circle cx="54" cy="8" r="3" stroke="currentColor" stroke-width="1"/>
        </svg>
      </div>
    </div>
  `;

  const coverUrl = resolveCoverImageUrl(post);
  if (!coverUrl) {
    return `<div class="${aspectClass} w-full overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">${fallbackPlate}</div>`;
  }

  return `
    <div class="${aspectClass} w-full overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] relative">
      <img
        src="${escapeHtml(coverUrl)}"
        alt="${escapeHtml(post.coverAlt || post.title)}"
        referrerpolicy="no-referrer"
        loading="${isHero ? 'eager' : 'lazy'}"
        decoding="async"
        class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
      />
      <div style="display:none" class="absolute inset-0">${fallbackPlate}</div>
    </div>
  `;
}

/** Secondary editorial article card (text-first metadata: category + reading time on top, author · date on one clean bottom line) */
export function renderArticleCard(post: Post): string {
  const saved = isBookmarked(post.id);
  const pillar = getPillarById(post.pillarId);
  return `
    <article class="group flex flex-col h-full">
      <a href="/post/${escapeHtml(post.slug)}" data-link class="block mb-4 focus-visible:rounded-lg">
        ${renderCoverVisual(post, 'aspect-[16/10]')}
      </a>
      <div class="flex items-center justify-between gap-2 mb-2 text-xs">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          ${pillar ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="text-[var(--accent-text)] font-medium hover:underline truncate">${escapeHtml(pillar.nameBn)}</a>` : ''}
          <span aria-hidden="true" class="text-[var(--text-muted)]">·</span>
          <span class="tabular-nums text-[var(--text-muted)] whitespace-nowrap">${toBnDigits(post.readingMinutes)} মিনিট পাঠ</span>
        </div>
        <button
          type="button"
          data-bookmark-toggle="${escapeHtml(post.id)}"
          aria-label="${saved ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
          class="shrink-0 p-1.5 -mt-1 -mr-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
        >
          ${saved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}
        </button>
      </div>
      <h3 class="font-editorial text-xl font-semibold leading-snug mb-2 text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors">
        <a href="/post/${escapeHtml(post.slug)}" data-link>${escapeHtml(post.title)}</a>
      </h3>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2 mb-4">
        ${escapeHtml(post.summary)}
      </p>
      <div class="mt-auto pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span class="truncate tabular-nums">${escapeHtml(post.authorName)} · ${escapeHtml(formatDhakaDate(post.publishedAt))}</span>
        <a href="/post/${escapeHtml(post.slug)}" data-link class="inline-flex items-center gap-1 text-[var(--accent-text)] font-medium hover:underline whitespace-nowrap shrink-0">
          পড়ুন ${icons.arrowRight('w-3.5 h-3.5')}
        </a>
      </div>
    </article>
  `;
}

/** Calm text-first minimalist editorial card (no heavy imagery — sharp typography & clear reading time) */
export function renderTextFirstCard(post: Post): string {
  const saved = isBookmarked(post.id);
  const topic = getTopicById(post.topicId);
  return `
    <article class="group flex flex-col h-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 transition-colors hover:border-[var(--border-strong)]">
      <div class="flex items-center justify-between gap-2 text-xs mb-2.5">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          ${topic ? `<span class="text-[var(--accent-text)] font-medium truncate">${escapeHtml(topic.nameBn)}</span><span aria-hidden="true" class="text-[var(--text-muted)]">·</span>` : ''}
          <span class="tabular-nums text-[var(--text-muted)] whitespace-nowrap">${toBnDigits(post.readingMinutes)} মিনিট পাঠ</span>
        </div>
        <button
          type="button"
          data-bookmark-toggle="${escapeHtml(post.id)}"
          aria-label="${saved ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
          class="shrink-0 p-1 -mt-0.5 -mr-1 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer"
        >
          ${saved ? icons.bookmarkFill('w-3.5 h-3.5 text-[var(--accent-text)]') : icons.bookmark('w-3.5 h-3.5')}
        </button>
      </div>
      <h4 class="font-editorial text-lg font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors mb-2">
        <a href="/post/${escapeHtml(post.slug)}" data-link>${escapeHtml(post.title)}</a>
      </h4>
      <p class="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2 mb-4">
        ${escapeHtml(post.summary)}
      </p>
      <div class="mt-auto pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span class="truncate tabular-nums">${escapeHtml(post.authorName)} · ${escapeHtml(formatDhakaDate(post.publishedAt))}</span>
        <a href="/post/${escapeHtml(post.slug)}" data-link class="text-[var(--accent-text)] font-medium hover:underline whitespace-nowrap shrink-0">পড়ুন →</a>
      </div>
    </article>
  `;
}

/** Compact text-led row card (Tier 3 editorial archive / popular rail) */
export function renderCompactPostRow(post: Post, indexNumber?: number): string {
  const pillar = getPillarById(post.pillarId);
  return `
    <article class="group py-4 border-b border-[var(--border-hairline)] last:border-b-0 flex gap-4 items-start">
      ${
        typeof indexNumber === 'number'
          ? `<span class="font-mono text-sm tabular-nums text-[var(--text-muted)] pt-0.5 shrink-0 w-6">${toBnDigits(String(indexNumber).padStart(2, '0'))}</span>`
          : ''
      }
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)] mb-1">
          <span>${escapeHtml(pillar?.nameBn || '')}</span>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">${toBnDigits(post.readingMinutes)} মিনিট</span>
          ${
            typeof indexNumber === 'number'
              ? `<span aria-hidden="true">·</span><span class="tabular-nums">${formatViewCount(post.totalViews)}</span>`
              : ''
          }
        </div>
        <h4 class="font-editorial text-base font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors">
          <a href="/post/${escapeHtml(post.slug)}" data-link>${escapeHtml(post.title)}</a>
        </h4>
      </div>
    </article>
  `;
}

/** Editorial empty state */
export function renderEmptyState(
  title: string,
  description: string,
  actionHtml = '',
  iconHtml = icons.search('w-6 h-6'),
): string {
  return `
    <div class="py-16 px-6 text-center">
      <span class="mx-auto mb-5 w-14 h-14 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] inline-flex items-center justify-center">
        ${iconHtml}
      </span>
      <h2 class="font-editorial text-2xl font-semibold text-[var(--text-primary)] mb-2">${escapeHtml(title)}</h2>
      <p class="text-sm md:text-base text-[var(--text-secondary)] max-w-md mx-auto mb-6 leading-relaxed">${escapeHtml(description)}</p>
      ${actionHtml}
    </div>
  `;
}

/** Non-blocking toast notification */
let toastTimer: number | undefined;
export function showToast(message: string, type: 'info' | 'success' | 'error' = 'info'): void {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 pointer-events-none';
    document.body.appendChild(container);
  }

  const colorStyle =
    type === 'success'
      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--border-strong)]'
      : type === 'error'
        ? 'bg-[var(--status-error)] text-white border-transparent'
        : 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--border-strong)]';

  container.innerHTML = `
    <div role="status" aria-live="polite" class="px-5 py-2.5 rounded-lg border text-sm font-medium shadow-lg whitespace-nowrap ${colorStyle}">
      ${escapeHtml(message)}
    </div>
  `;

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (container) container.innerHTML = '';
  }, 2600);
}
