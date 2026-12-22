import {
  getActivePillars,
  getDb,
  getPillarById,
  getPillarBySlug,
  getPostCountByPillar,
  getPostCountByTopic,
  getPublishedPosts,
  getTopicById,
  getTopicBySlug,
  isBookmarked,
} from '../services/dataStore';
import { renderArticleCard, renderEmptyState } from '../components/ui';
import { icons } from '../components/icons';
import {
  escapeHtml,
  formatDhakaDate,
  normalizeBn,
  toBnDigits,
  updateDocumentMeta,
} from '../utils/format';

/** All 12 Pillars & 140 Topics Directory (/pillars) — Beautiful Collapsible Dropdowns */
export function renderAllPillarsPage(): string {
  const { settings, topics } = getDb();
  const pillars = getActivePillars();

  updateDocumentMeta({
    title: `১২টি স্তম্ভ ও ১৪০টি বিষয় — ${settings.siteName}`,
    description: 'পরিসরের ১২টি মূল জ্ঞানস্তম্ভ এবং ১৪০টি বিষয়ের পূর্ণাঙ্গ সূচিপত্র।',
    robots: 'index, follow',
  });

  return `
    <div class="page-enter max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div class="mb-8 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">পূর্ণাঙ্গ জ্ঞানসূচি</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] mb-3">
          ${toBnDigits(pillars.length)}টি স্তম্ভ ও ${toBnDigits(topics.length)}টি বিষয়
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
          প্রতিটি স্তম্ভে ক্লিক করে তার অন্তর্ভুক্ত বিষয়সমূহ খুলুন বা বন্ধ করুন। যেসব বিষয়ে প্রবন্ধ প্রকাশিত হয়েছে তার পাশে সংখ্যাটি দেখানো হয়েছে। প্রয়োজন অনুযায়ী সম্পাদক প্যানেল থেকে যেকোনো সময় নতুন স্তম্ভ ও বিষয় যুক্ত করা যাবে।
        </p>

        <div class="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <div class="relative flex-1">
            <input
              type="search"
              id="directory-topic-search"
              placeholder="যেকোনো স্তম্ভ বা বিষয় খুঁজুন (বাংলা বা ইংরেজি)..."
              class="w-full h-11 pl-4 pr-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <span class="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none">${icons.search('w-4 h-4')}</span>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              id="directory-expand-all"
              class="h-11 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer whitespace-nowrap"
            >
              সবগুলো খুলুন
            </button>
            <button
              type="button"
              id="directory-collapse-all"
              class="h-11 px-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer whitespace-nowrap"
            >
              সবগুলো বন্ধ করুন
            </button>
          </div>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <label class="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer select-none whitespace-nowrap">
            <input type="checkbox" id="directory-only-with-posts" class="accent-[var(--accent)] w-4 h-4" />
            <span>শুধু প্রকাশিত বিষয় দেখান</span>
          </label>
          <span id="directory-status-count" class="tabular-nums">মোট ${toBnDigits(pillars.length)}টি স্তম্ভ · ${toBnDigits(topics.length)}টি বিষয়</span>
        </div>
      </div>

      <div id="pillars-directory-grid" class="space-y-3.5">
        ${renderDirectoryAccordions(pillars, topics, '', false, new Set([pillars[0]?.id || '']))}
      </div>
    </div>
  `;
}

function renderDirectoryAccordions(
  pillars: ReturnType<typeof getActivePillars>,
  topics: ReturnType<typeof getDb>['topics'],
  query: string,
  onlyWithPosts: boolean,
  openIds: Set<string>,
): string {
  const norm = normalizeBn(query);
  const autoOpen = Boolean(norm || onlyWithPosts);

  const items = pillars
    .map((pillar) => {
      const pCount = getPostCountByPillar(pillar.id);
      const allPillarTopics = topics.filter((t) => t.pillarId === pillar.id && t.isActive);
      const pillarMatch =
        !norm || normalizeBn(pillar.nameBn).includes(norm) || normalizeBn(pillar.nameEn).includes(norm);

      const pillarTopics = allPillarTopics
        .filter((t) => !onlyWithPosts || getPostCountByTopic(t.id) > 0)
        .filter(
          (t) =>
            pillarMatch ||
            !norm ||
            normalizeBn(t.nameBn).includes(norm) ||
            normalizeBn(t.nameEn).includes(norm),
        );

      if (norm && !pillarMatch && pillarTopics.length === 0) return '';
      if (onlyWithPosts && pillarTopics.length === 0 && pCount === 0) return '';

      const isOpen = autoOpen || openIds.has(pillar.id);
      const activeTopicsCount = allPillarTopics.filter((t) => getPostCountByTopic(t.id) > 0).length;

      return `
        <section
          class="pillar-accordion rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden transition-all"
          data-pillar-id="${escapeHtml(pillar.id)}"
          data-open="${isOpen ? 'true' : 'false'}"
        >
          <!-- Dropdown Header Button -->
          <button
            type="button"
            data-accordion-toggle="${escapeHtml(pillar.id)}"
            aria-expanded="${isOpen ? 'true' : 'false'}"
            aria-controls="accordion-panel-${escapeHtml(pillar.id)}"
            class="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[var(--bg-surface)]/50 transition-colors cursor-pointer"
          >
            <div class="flex items-start gap-3.5 min-w-0 flex-1">
              <span class="font-mono text-xs tabular-nums text-[var(--accent-text)] bg-[var(--accent-soft)] px-2 py-1 rounded-md shrink-0 mt-0.5">
                ${toBnDigits(String(pillar.sortOrder).padStart(2, '0'))}
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 class="font-editorial text-lg sm:text-xl font-semibold text-[var(--text-primary)] leading-snug">
                    ${escapeHtml(pillar.nameBn)}
                  </h2>
                  <span class="hidden sm:inline text-xs text-[var(--text-muted)] truncate">
                    ${escapeHtml(pillar.nameEn)}
                  </span>
                </div>
                <p class="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed line-clamp-2">
                  ${escapeHtml(pillar.description)}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-3 sm:gap-4 shrink-0">
              <div class="hidden sm:flex flex-col items-end text-xs tabular-nums text-[var(--text-muted)]">
                <span>${toBnDigits(pillarTopics.length)}টি বিষয়</span>
                <span class="${pCount > 0 ? 'text-[var(--accent-text)] font-medium' : ''}">
                  ${pCount > 0 ? `${toBnDigits(pCount)}টি লেখা` : '—'}
                  ${activeTopicsCount > 0 ? ` (${toBnDigits(activeTopicsCount)} সক্রিয়)` : ''}
                </span>
              </div>
              <span class="w-8 h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/65 flex items-center justify-center text-[var(--text-secondary)] pillar-accordion-chevron shrink-0">
                ${icons.chevronDown('w-4 h-4')}
              </span>
            </div>
          </button>

          <!-- Collapsible Topics Body -->
          <div
            id="accordion-panel-${escapeHtml(pillar.id)}"
            class="${isOpen ? '' : 'hidden'} border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/25 px-5 sm:px-6 py-4 sm:py-5"
          >
            <div class="sm:hidden mb-3 text-xs text-[var(--text-muted)] tabular-nums">
              ${toBnDigits(pillarTopics.length)}টি বিষয় · ${pCount > 0 ? `${toBnDigits(pCount)}টি লেখা` : 'এখনো লেখা নেই'}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              ${pillarTopics
                .map((t) => {
                  const cnt = getPostCountByTopic(t.id);
                  return `
                    <a
                      href="/topic/${escapeHtml(t.slug)}"
                      data-link
                      class="group flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg border transition-colors ${
                        cnt > 0
                          ? 'bg-[var(--bg-reading)] border-[var(--border-strong)]/70 hover:border-[var(--accent)] text-[var(--text-primary)]'
                          : 'bg-[var(--bg-reading)]/60 border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-reading)] text-[var(--text-secondary)]'
                      }"
                    >
                      <span class="text-sm ${cnt > 0 ? 'font-medium' : ''} group-hover:text-[var(--accent-text)] transition-colors truncate">
                        ${escapeHtml(t.nameBn)}
                      </span>
                      <span class="text-xs tabular-nums shrink-0 ${cnt > 0 ? 'text-[var(--accent-text)] font-semibold' : 'text-[var(--text-muted)]'}">
                        ${cnt > 0 ? toBnDigits(cnt) : '—'}
                      </span>
                    </a>
                  `;
                })
                .join('')}
            </div>

            <div class="mt-4 pt-3 border-t border-[var(--border-hairline)]/80 flex items-center justify-between gap-3">
              <span class="text-xs text-[var(--text-muted)] truncate">${escapeHtml(pillar.nameEn)}</span>
              <a
                href="/pillar/${escapeHtml(pillar.slug)}"
                data-link
                class="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0"
              >
                <span>স্তম্ভ পাতায় যান</span>
                ${icons.arrowRight('w-4 h-4')}
              </a>
            </div>
          </div>
        </section>
      `;
    })
    .filter(Boolean)
    .join('');

  return items || renderEmptyState('কোনো স্তম্ভ বা বিষয় মেলেনি', 'অনুসন্ধান শব্দ পরিবর্তন করে আবার চেষ্টা করুন।');
}

export function bindAllPillarsEvents(onNavigate?: (url: string) => void): void {
  const input = document.getElementById('directory-topic-search') as HTMLInputElement | null;
  const onlyPosts = document.getElementById('directory-only-with-posts') as HTMLInputElement | null;
  const expandAllBtn = document.getElementById('directory-expand-all');
  const collapseAllBtn = document.getElementById('directory-collapse-all');
  const statusEl = document.getElementById('directory-status-count');
  const grid = document.getElementById('pillars-directory-grid');
  if (!input || !onlyPosts || !grid) return;

  const pillars = getActivePillars();
  const openIds = new Set<string>(pillars[0] ? [pillars[0].id] : []);

  const wireAccordionHandlers = () => {
    grid.querySelectorAll<HTMLButtonElement>('[data-accordion-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.accordionToggle || '';
        const section = btn.closest('.pillar-accordion') as HTMLElement | null;
        const panel = document.getElementById(`accordion-panel-${id}`);
        if (!section || !panel) return;
        const currentlyOpen = section.dataset.open === 'true';
        const nextOpen = !currentlyOpen;
        section.dataset.open = nextOpen ? 'true' : 'false';
        btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        panel.classList.toggle('hidden', !nextOpen);
        if (nextOpen) openIds.add(id);
        else openIds.delete(id);
      });
    });

    if (onNavigate) {
      grid.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
        a.addEventListener('click', (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          const href = a.getAttribute('href');
          if (!href || !href.startsWith('/')) return;
          e.preventDefault();
          onNavigate(href);
        });
      });
    }
  };

  const refresh = () => {
    const db = getDb();
    const activePillars = getActivePillars();
    grid.innerHTML = renderDirectoryAccordions(
      activePillars,
      db.topics,
      input.value,
      onlyPosts.checked,
      openIds,
    );
    if (statusEl) {
      const visiblePillars = grid.querySelectorAll('.pillar-accordion').length;
      const visibleTopics = grid.querySelectorAll('.pillar-accordion a[href^="/topic/"]').length;
      statusEl.textContent = `প্রদর্শিত: ${toBnDigits(visiblePillars)}টি স্তম্ভ · ${toBnDigits(visibleTopics)}টি বিষয়`;
    }
    wireAccordionHandlers();
  };

  expandAllBtn?.addEventListener('click', () => {
    getActivePillars().forEach((p) => openIds.add(p.id));
    refresh();
  });

  collapseAllBtn?.addEventListener('click', () => {
    openIds.clear();
    input.value = '';
    refresh();
  });

  input.addEventListener('input', refresh);
  onlyPosts.addEventListener('change', refresh);
  wireAccordionHandlers();
}

function getBanglaMonogram(text: string): string {
  const cleaned = (text || 'প').trim();
  if (!cleaned) return 'প';
  // Prefer Intl.Segmenter for proper Bangla grapheme clusters (conjuncts/vowel signs)
  try {
    const Segmenter = (Intl as unknown as { Segmenter?: new (lang: string, opts: { granularity: 'grapheme' }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
    if (Segmenter) {
      const segs = Array.from(new Segmenter('bn', { granularity: 'grapheme' }).segment(cleaned));
      if (segs[0]?.segment) return segs[0].segment;
    }
  } catch {}
  return Array.from(cleaned)[0] || 'প';
}

function renderOtherCategoriesSidebar(currentPillarId?: string): string {
  const allPillars = getActivePillars();
  const otherPillars = allPillars.filter((pillar) => pillar.id !== currentPillarId);
  return `
    <aside class="other-categories-sidebar lg:col-span-4 xl:col-span-3 min-w-0 lg:sticky lg:top-24">
      <section class="other-categories-widget">
        <div class="widget-header">
          <h2 class="widget-title">অন্যান্য বিভাগ</h2>
          <a href="/pillars" data-link class="widget-all-link">সবগুলো ${toBnDigits(allPillars.length)}</a>
        </div>
        <ul class="category-list">
          ${otherPillars.map((pillar) => `
            <li class="category-item">
              <a href="/pillar/${escapeHtml(pillar.slug)}" data-link aria-label="${escapeHtml(pillar.nameBn)} বিভাগ">
                <span class="monogram-circle" aria-hidden="true">${escapeHtml(getBanglaMonogram(pillar.nameBn))}</span>
                <span class="category-name">${escapeHtml(pillar.nameBn)}</span>
              </a>
            </li>
          `).join('')}
        </ul>
      </section>
    </aside>
  `;
}
function renderCategoryFeaturedCard(
  post: ReturnType<typeof getPublishedPosts>[number],
  label: string,
  monogramSource: string,
): string {
  const pillar = getPillarById(post.pillarId);
  const topic = getTopicById(post.topicId);
  const saved = isBookmarked(post.id);
  const monogram = getBanglaMonogram(monogramSource || pillar?.nameBn || post.title);
  const plateIndex = pillar ? toBnDigits(String(pillar.sortOrder).padStart(2, '0')) : '০১';

  const monogramPlate = `
    <div
      class="relative w-full h-full min-h-[250px] sm:min-h-[300px] p-7 flex flex-col justify-between bg-[var(--bg-surface)] text-[var(--text-primary)] overflow-hidden"
      style="background-image: radial-gradient(circle at 78% 22%, var(--accent-soft), transparent 62%), linear-gradient(145deg, var(--bg-surface), var(--bg-reading));"
    >
      <div class="flex items-center justify-between text-xs text-[var(--text-muted)] border-b border-[var(--border-hairline)] pb-3 relative z-10">
        <span class="font-medium truncate">${escapeHtml(pillar?.nameBn || label)}</span>
        <span class="font-mono tabular-nums">${plateIndex}</span>
      </div>
      <div class="flex-1 flex items-center justify-center relative py-4">
        <span
          aria-hidden="true"
          class="font-editorial text-[6.5rem] sm:text-[8rem] font-bold leading-none select-none text-[var(--accent-text)] opacity-90 transition-transform duration-500 group-hover:scale-105"
        >
          ${escapeHtml(monogram)}
        </span>
      </div>
      <div class="flex items-center justify-between text-xs text-[var(--text-muted)] border-t border-[var(--border-hairline)] pt-3 relative z-10">
        <span class="truncate">${escapeHtml(topic?.nameBn || label)}</span>
        <span class="whitespace-nowrap">বিশেষ নিবন্ধ</span>
      </div>
    </div>
  `;

  const mediaHtml = post.coverImageUrl
    ? `
      <div class="relative w-full h-full min-h-[240px] sm:min-h-[300px] overflow-hidden bg-[var(--bg-surface)]">
        <img
          src="${escapeHtml(post.coverImageUrl)}"
          alt="${escapeHtml(post.coverAlt || post.title)}"
          referrerpolicy="no-referrer"
          loading="eager"
          decoding="async"
          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        />
        <div style="display:none" class="absolute inset-0">${monogramPlate}</div>
      </div>`
    : monogramPlate;

  return `
    <article class="group mb-12 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden transition-all hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-soft)]">
      <div class="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <a href="/post/${escapeHtml(post.slug)}" data-link class="lg:col-span-5 block overflow-hidden">
          ${mediaHtml}
        </a>
        <div class="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div>
            <div class="flex items-center justify-between gap-3 mb-4 text-xs">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                <span class="text-[var(--accent-text)] font-semibold">${escapeHtml(topic?.nameBn || pillar?.nameBn || label)}</span>
                <span aria-hidden="true" class="text-[var(--text-muted)]">·</span>
                <span class="tabular-nums text-[var(--text-muted)] whitespace-nowrap">${toBnDigits(post.readingMinutes)} মিনিট পাঠ</span>
                <span aria-hidden="true" class="text-[var(--text-muted)]">·</span>
                <span class="text-[var(--text-muted)] whitespace-nowrap">শীর্ষ লেখা</span>
              </div>
              <button
                type="button"
                data-bookmark-toggle="${escapeHtml(post.id)}"
                aria-label="${saved ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
                class="shrink-0 p-1.5 -mr-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              >
                ${saved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}
              </button>
            </div>
            <h2 class="font-editorial text-2xl sm:text-3xl font-bold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors mb-3.5">
              <a href="/post/${escapeHtml(post.slug)}" data-link>${escapeHtml(post.title)}</a>
            </h2>
            <p class="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              ${escapeHtml(post.summary)}
            </p>
          </div>
          <div class="pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <span class="text-[var(--text-muted)] tabular-nums">${escapeHtml(post.authorName)} · ${escapeHtml(formatDhakaDate(post.publishedAt))}</span>
            <a
              href="/post/${escapeHtml(post.slug)}"
              data-link
              class="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0"
            >
              <span>পড়ুন</span>
              ${icons.arrowRight('w-4 h-4')}
            </a>
          </div>
        </div>
      </div>
    </article>
  `;
}

function getCategoryPaginationSlice<T>(items: T[], rawPage: number): {
  page: number;
  totalPages: number;
  featured: T | null;
  gridItems: T[];
} {
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.max(1, Math.min(totalPages, Number.isFinite(rawPage) ? Math.floor(rawPage) : 1));
  if (items.length === 0) {
    return { page: 1, totalPages: 1, featured: null, gridItems: [] };
  }
  if (page === 1) {
    return {
      page: 1,
      totalPages,
      featured: items[0],
      gridItems: items.slice(1, pageSize),
    };
  }
  const start = (page - 1) * pageSize;
  return {
    page,
    totalPages,
    featured: null,
    gridItems: items.slice(start, start + pageSize),
  };
}
function renderPaginationBar(basePath: string, page: number, totalPages: number): string {
  const pageHref = (n: number) => (n <= 1 ? basePath : `${basePath}?page=${n}`);
  const hasPrev = page > 1;
  const hasNext = page < totalPages;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return `
    <nav aria-label="পৃষ্ঠা বিন্যাস" class="mt-14 pt-8 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
      ${
        hasPrev
          ? `<a href="${escapeHtml(pageHref(page - 1))}" data-link class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors">← নতুন</a>`
          : `<span class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-hairline)] text-sm text-[var(--text-muted)] opacity-55 cursor-not-allowed select-none">← নতুন</span>`
      }

      <div class="flex items-center gap-2">
        ${pages
          .map((n) =>
            n === page
              ? `<span aria-current="page" class="w-9 h-9 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold tabular-nums inline-flex items-center justify-center shadow-sm">${toBnDigits(n)}</span>`
              : `<a href="${escapeHtml(pageHref(n))}" data-link class="w-9 h-9 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-reading)] text-sm text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] tabular-nums inline-flex items-center justify-center transition-colors">${toBnDigits(n)}</a>`,
          )
          .join('')}
      </div>

      ${
        hasNext
          ? `<a href="${escapeHtml(pageHref(page + 1))}" data-link class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors">পুরোনো →</a>`
          : `<span class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border-hairline)] text-sm text-[var(--text-muted)] opacity-55 cursor-not-allowed select-none">পুরোনো →</span>`
      }
    </nav>
  `;
}

/** Single Pillar Page (/pillar/:slug) */
export function renderPillarPage(slug: string, params?: URLSearchParams): string {
  const { settings, topics } = getDb();
  const pillar = getPillarBySlug(slug);
  if (!pillar) {
    updateDocumentMeta({ title: `স্তম্ভ পাওয়া যায়নি — ${settings.siteName}`, description: 'অনুরোধকৃত স্তম্ভটি পাওয়া যায়নি।', robots: 'noindex, follow' });
    return `<div class="max-w-3xl mx-auto px-4 py-20">${renderEmptyState('স্তম্ভ পাওয়া যায়নি', 'আপনি যে জ্ঞানস্তম্ভটি খুঁজছেন তা পাওয়া যায়নি।', `<a href="/pillars" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">সব স্তম্ভ দেখুন</a>`)}</div>`;
  }

  const posts = getPublishedPosts().filter((p) => p.pillarId === pillar.id);
  const allPillarTopics = topics.filter((t) => t.pillarId === pillar.id && t.isActive);
  const activeWithPosts = allPillarTopics.filter((t) => getPostCountByTopic(t.id) > 0);
  const visibleTopics = settings.showEmptyTopicsInNav ? allPillarTopics : activeWithPosts;

  const rawPage = Number(params?.get('page') || '1');
  const { page, totalPages, featured, gridItems } = getCategoryPaginationSlice(posts, rawPage);

  updateDocumentMeta({
    title: `${pillar.nameBn} — ${settings.siteName}`,
    description: pillar.description,
    robots: posts.length > 0 ? 'index, follow' : 'noindex, follow',
  });

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div class="category-page-layout grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-start">
        <main class="category-page-main lg:col-span-8 xl:col-span-9 min-w-0">
      <nav aria-label="অবস্থান নির্দেশক" class="text-xs text-[var(--text-muted)] mb-6 flex flex-wrap items-center gap-2">
        <a href="/search" data-link class="hover:text-[var(--accent-text)]">সব লেখা</a>
        <span aria-hidden="true">/</span>
        <a href="/pillars" data-link class="hover:text-[var(--accent-text)]">স্তম্ভসমূহ</a>
        <span aria-hidden="true">/</span>
        <span class="text-[var(--text-primary)]">${escapeHtml(pillar.nameBn)}</span>
      </nav>

      <header class="pb-8 mb-10 border-b border-[var(--border-hairline)]">
        <div class="flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)] mb-2 tabular-nums">
          <span class="font-mono">স্তম্ভ ${toBnDigits(String(pillar.sortOrder).padStart(2, '0'))}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml(pillar.nameEn)}</span>
          <span aria-hidden="true">·</span>
          <span>${toBnDigits(posts.length)}টি লেখা · পৃষ্ঠা ${toBnDigits(page)} / ${toBnDigits(totalPages)}</span>
          <span class="text-[var(--text-muted)]">(${posts.length} pieces · Page ${page} of ${totalPages})</span>
        </div>
        <h1 class="font-editorial text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-[var(--text-primary)] mb-3 leading-tight">
          ${escapeHtml(pillar.nameBn)}
        </h1>
        <p class="text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          ${escapeHtml(pillar.description)}
        </p>

        ${
          visibleTopics.length > 0
            ? `
          <div class="mt-6 flex flex-wrap gap-2">
            ${visibleTopics
              .map(
                (t) => `
              <a href="/topic/${escapeHtml(t.slug)}" data-link class="px-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors">
                ${escapeHtml(t.nameBn)} <span class="text-xs tabular-nums text-[var(--text-muted)]">(${toBnDigits(getPostCountByTopic(t.id))})</span>
              </a>`,
              )
              .join('')}
          </div>`
            : ''
        }
      </header>

      ${
        posts.length > 0
          ? `
            ${featured ? renderCategoryFeaturedCard(featured, pillar.nameBn, pillar.nameBn) : ''}
            ${
              gridItems.length > 0
                ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">${gridItems.map(renderArticleCard).join('')}</div>`
                : ''
            }
            ${renderPaginationBar(`/pillar/${encodeURIComponent(pillar.slug)}`, page, totalPages)}
          `
          : renderEmptyState(
              'এই স্তম্ভে এখনো কোনো প্রবন্ধ নেই',
              'সম্পাদক কর্তৃক নতুন প্রবন্ধ প্রকাশিত হলে তা এখানে দেখা যাবে।',
              `<a href="/pillars" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">অন্য স্তম্ভ দেখুন</a>`,
            )
      }

      ${
        allPillarTopics.length > visibleTopics.length
          ? `
        <details class="mt-14 pt-6 border-t border-[var(--border-hairline)]">
          <summary class="text-sm font-medium text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text-primary)]">
            এই স্তম্ভের অন্তর্ভুক্ত আরও ${toBnDigits(allPillarTopics.length - visibleTopics.length)}টি বিষয় দেখুন (এখনো প্রবন্ধ যুক্ত হয়নি)
          </summary>
          <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-sm">
            ${allPillarTopics
              .filter((t) => getPostCountByTopic(t.id) === 0)
              .map(
                (t) => `<a href="/topic/${escapeHtml(t.slug)}" data-link class="px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)]/60 text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:border-[var(--border-strong)] transition-colors">${escapeHtml(t.nameBn)}</a>`,
              )
              .join('')}
          </div>
        </details>`
          : ''
      }
      </main>
      ${renderOtherCategoriesSidebar(pillar.id)}
      </div>
    </div>
  `;
}

export function renderTopicPage(slug: string, params?: URLSearchParams): string {
  const { settings } = getDb();
  const topic = getTopicBySlug(slug);
  if (!topic) {
    updateDocumentMeta({ title: `বিষয় পাওয়া যায়নি — ${settings.siteName}`, description: 'অনুরোধকৃত বিষয়টি পাওয়া যায়নি।', robots: 'noindex, follow' });
    return `<div class="max-w-3xl mx-auto px-4 py-20">${renderEmptyState('বিষয় পাওয়া যায়নি', 'আপনি যে বিষয়টি খুঁজছেন তা পাওয়া যায়নি।', `<a href="/pillars" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">সব বিষয় দেখুন</a>`)}</div>`;
  }

  const pillar = getPillarById(topic.pillarId);
  const posts = getPublishedPosts().filter((p) => p.topicId === topic.id);

  const rawPage = Number(params?.get('page') || '1');
  const { page, totalPages, featured, gridItems } = getCategoryPaginationSlice(posts, rawPage);

  // Mark empty topics as noindex per specification
  updateDocumentMeta({
    title: `${topic.nameBn} — ${settings.siteName}`,
    description: topic.description || `${pillar?.nameBn || ''} বিষয়ের প্রবন্ধসমূহ।`,
    robots: posts.length > 0 ? 'index, follow' : 'noindex, follow',
  });

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div class="category-page-layout grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-start">
        <main class="category-page-main lg:col-span-8 xl:col-span-9 min-w-0">
      <nav aria-label="অবস্থান নির্দেশক" class="text-xs text-[var(--text-muted)] mb-6 flex flex-wrap items-center gap-2">
        <a href="/search" data-link class="hover:text-[var(--accent-text)]">সব লেখা</a>
        <span aria-hidden="true">/</span>
        ${
          pillar
            ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="hover:text-[var(--accent-text)]">${escapeHtml(pillar.nameBn)}</a><span aria-hidden="true">/</span>`
            : ''
        }
        <span class="text-[var(--text-primary)]">${escapeHtml(topic.nameBn)}</span>
      </nav>

      <header class="pb-8 mb-10 border-b border-[var(--border-hairline)]">
        <div class="flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)] mb-2 tabular-nums">
          <span>${escapeHtml(pillar?.nameBn || 'বিষয়')}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml(topic.nameEn)}</span>
          <span aria-hidden="true">·</span>
          <span>${toBnDigits(posts.length)}টি লেখা · পৃষ্ঠা ${toBnDigits(page)} / ${toBnDigits(totalPages)}</span>
          <span class="text-[var(--text-muted)]">(${posts.length} pieces · Page ${page} of ${totalPages})</span>
        </div>
        <h1 class="font-editorial text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-[var(--text-primary)] mb-3 leading-tight">
          ${escapeHtml(topic.nameBn)}
        </h1>
        <p class="text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          ${escapeHtml(topic.description)}
        </p>
      </header>

      ${
        posts.length > 0
          ? `
            ${featured ? renderCategoryFeaturedCard(featured, topic.nameBn, topic.nameBn) : ''}
            ${
              gridItems.length > 0
                ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">${gridItems.map(renderArticleCard).join('')}</div>`
                : ''
            }
            ${renderPaginationBar(`/topic/${encodeURIComponent(topic.slug)}`, page, totalPages)}
          `
          : renderEmptyState(
              'এই বিষয়ে এখনো কোনো প্রবন্ধ প্রকাশিত হয়নি',
              'নতুন লেখা যুক্ত হলে তা এখানে দেখা যাবে। ততক্ষণ এই স্তম্ভের অন্যান্য প্রবন্ধ পড়তে পারেন।',
              pillar
                ? `<a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">${escapeHtml(pillar.nameBn)} পাতায় যান</a>`
                : `<a href="/" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">মূলপাতায় ফিরে যান</a>`,
            )
      }
      </main>
      ${renderOtherCategoriesSidebar(pillar?.id)}
      </div>
    </div>
  `;
}
