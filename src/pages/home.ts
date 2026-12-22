import {
  getActivePillars,
  getDb,
  getFeaturedPosts,
  getPopularPosts,
  getPostBySlug,
  getPostCountByPillar,
  getPostCountByTopic,
  getPublishedPosts,
  getTopicById,
  isBookmarked,
  searchPublishedPosts,
  subscribeToNewsletter,
} from '../services/dataStore';
import {
  renderArticleCard,
  renderCompactPostRow,
  renderCoverVisual,
  renderEmptyState,
  renderPostMeta,
  showToast,
} from '../components/ui';
import { CONTINENTS, getCountriesByContinent, getWorldStats } from '../data/worldGeo';
import { READING_LISTS } from '../data/readingLists';
import { getPillarIcon, icons } from '../components/icons';
import { getWriterMonogram, getWriterSummaries } from './writers';
import { escapeHtml, formatDhakaDate, normalizeBn, toBnDigits, updateDocumentMeta } from '../utils/format';

export function renderHomePage(): string {
  const { settings, topics } = getDb();
  const pillars = getActivePillars();
  const worldStats = getWorldStats();
  const featured = getFeaturedPosts();
  const lead = featured[0];
  const secondaryFeatured = featured.slice(1, 4);
  const allPublished = getPublishedPosts();
  const popular = getPopularPosts(5);
  const writers = getWriterSummaries().slice(0, 6);
  const activeTopicsWithPosts = topics.filter(
    (t) => t.isActive && getPostCountByTopic(t.id) > 0,
  );

  updateDocumentMeta({
    title: settings.siteName,
    description: settings.heroSubtitle,
    robots: 'index, follow',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: settings.siteName,
      inLanguage: 'bn',
      description: settings.heroSubtitle,
    },
  });

  const leadSaved = lead ? isBookmarked(lead.id) : false;

  return `
    <div class="page-enter">
      <!-- 1. Editorial Hero & Lead Story (Balanced 2-Column Split) -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16 border-b border-[var(--border-hairline)]">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div class="lg:col-span-5 flex flex-col justify-between py-1">
            <div>
              ${settings.siteTagline ? `<p class="text-xs font-medium text-[var(--accent-text)] mb-4">${escapeHtml(settings.siteTagline)}</p>` : ''}
              <h1 class="font-editorial text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.24] text-[var(--text-primary)] mb-5">
                ${escapeHtml(settings.heroHeadline)}
              </h1>
              <p class="text-base text-[var(--text-secondary)] leading-relaxed mb-7 max-w-prose">
                ${escapeHtml(settings.heroSubtitle)}
              </p>
              <div class="flex flex-wrap items-center gap-3">
                ${
                  lead
                    ? `<a href="/post/${escapeHtml(lead.slug)}" data-link class="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap">${escapeHtml(settings.heroCtaText)} ${icons.arrowRight('w-4 h-4')}</a>`
                    : ''
                }
                <a href="/pillars" data-link class="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] text-sm font-medium hover:bg-[var(--bg-surface)] transition-colors whitespace-nowrap">
                  ১২টি স্তম্ভ দেখুন
                </a>
              </div>
            </div>

            ${
              lead
                ? `
              <div class="mt-8 pt-6 border-t border-[var(--border-hairline)]">
                <div class="flex items-center justify-between gap-2 mb-2 text-xs">
                  <div class="flex flex-wrap items-center gap-x-2 text-[var(--text-muted)]">
                    <span class="text-[var(--accent-text)] font-medium">প্রধান নির্বাচিত প্রবন্ধ</span>
                    <span aria-hidden="true">·</span>
                    <span class="tabular-nums">${toBnDigits(lead.readingMinutes)} মিনিট পাঠ</span>
                  </div>
                  <button
                    type="button"
                    data-bookmark-toggle="${escapeHtml(lead.id)}"
                    aria-label="${leadSaved ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
                    class="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer"
                  >
                    ${leadSaved ? icons.bookmarkFill('w-4 h-4 text-[var(--accent-text)]') : icons.bookmark('w-4 h-4')}
                  </button>
                </div>
                <h2 class="font-editorial text-xl font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors mb-2">
                  <a href="/post/${escapeHtml(lead.slug)}" data-link>${escapeHtml(lead.title)}</a>
                </h2>
                <p class="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3 mb-3">
                  ${escapeHtml(lead.summary)}
                </p>
                <div class="text-xs text-[var(--text-muted)] tabular-nums">
                  ${escapeHtml(lead.authorName)} · ${escapeHtml(formatDhakaDate(lead.publishedAt))}
                </div>
              </div>`
                : ''
            }
          </div>

          <div class="lg:col-span-7">
            ${
              lead
                ? `<a href="/post/${escapeHtml(lead.slug)}" data-link class="group block h-full min-h-[260px]">
                    ${renderCoverVisual(lead, 'h-full aspect-[16/10] lg:aspect-auto', true)}
                  </a>`
                : ''
            }
          </div>
        </div>

        <!-- Secondary Featured Trio -->
        ${
          secondaryFeatured.length > 0
            ? `
          <div class="mt-12 pt-10 border-t border-[var(--border-hairline)]">
            <div class="flex items-center justify-between mb-6">
              <h2 class="font-editorial text-2xl font-semibold text-[var(--text-primary)]">নির্বাচিত পাঠ</h2>
              <a href="/search?sort=popular" data-link class="text-sm font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap">সব জনপ্রিয় লেখা</a>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
              ${secondaryFeatured.map((post) => renderArticleCard(post)).join('')}
            </div>
          </div>`
            : ''
        }
      </section>

      <!-- 2A. Scrollable World & Bangladesh Strip (Placed before স্তম্ভসমূহ) -->
      <section class="border-b border-[var(--border-hairline)] bg-[var(--bg-reading)]" aria-label="বিশ্ব ও বাংলাদেশ পরিচিতি">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div class="flex flex-wrap items-baseline justify-between gap-3 mb-3">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2 class="text-sm font-semibold text-[var(--text-primary)]">বিশ্ব ও বাংলাদেশ পরিচিতি</h2>
              <span class="text-xs text-[var(--text-muted)] tabular-nums">
                ${toBnDigits(worldStats.continents)}টি মহাদেশ · ${toBnDigits(worldStats.unMembers)}টি জাতিসংঘ সদস্যরাষ্ট্রসহ ${toBnDigits(worldStats.totalEntries)}টি দেশ ও অঞ্চল
              </span>
            </div>
            <div class="flex items-center gap-4 text-xs">
              <a href="/world?country=BD" data-link class="font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap">বাংলাদেশ প্রশাসনিক সূচি</a>
              <a href="/world" data-link class="font-medium text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:underline whitespace-nowrap">সম্পূর্ণ বিশ্বসূচি</a>
            </div>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <a href="/world?country=BD" data-link class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-sm font-medium text-[var(--accent-text)] hover:opacity-90 whitespace-nowrap shrink-0">
              <span>বাংলাদেশ</span>
              <span class="text-xs tabular-nums opacity-80">${toBnDigits(worldStats.bdDivisions)} বিভাগ · ${toBnDigits(worldStats.bdDistricts)} জেলা</span>
            </a>
            ${CONTINENTS.map((cont) => {
              const count = getCountriesByContinent(cont.id).length;
              return `
                <a href="/world?continent=${escapeHtml(cont.id)}" data-link class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors whitespace-nowrap shrink-0">
                  <span>${escapeHtml(cont.nameBn)}</span>
                  <span class="text-xs tabular-nums text-[var(--text-muted)]">${toBnDigits(count)}</span>
                </a>
              `;
            }).join('')}
          </div>
        </div>
      </section>

      <!-- 2B. Scrollable 12-Pillar Strip -->
      <section class="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/45" aria-label="জ্ঞানস্তম্ভসমূহ">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div class="flex flex-wrap items-baseline justify-between gap-4 mb-3">
            <div class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2 class="text-sm font-semibold text-[var(--text-primary)]">জ্ঞানস্তম্ভসমূহ</h2>
              <span class="text-xs text-[var(--text-muted)] tabular-nums">
                ${toBnDigits(pillars.length)}টি মূল স্তম্ভ · ${toBnDigits(topics.length)}টি বিষয় (${toBnDigits(activeTopicsWithPosts.length)}টি প্রকাশিত)
              </span>
            </div>
            <a href="/pillars" data-link class="text-xs font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0">সম্পূর্ণ সূচি</a>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            ${pillars
              .map((pillar) => {
                const count = getPostCountByPillar(pillar.id);
                return `
                  <a
                    href="/pillar/${escapeHtml(pillar.slug)}"
                    data-link
                    class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span class="font-mono text-xs tabular-nums text-[var(--text-muted)]">${toBnDigits(String(pillar.sortOrder).padStart(2, '0'))}</span>
                    <span>${escapeHtml(pillar.nameBn)}</span>
                    ${count > 0 ? `<span class="text-xs tabular-nums text-[var(--text-muted)]">(${toBnDigits(count)})</span>` : ''}
                  </a>
                `;
              })
              .join('')}
          </div>
        </div>
      </section>

      <!-- 3. Interactive Filter & Quick Search Toolbar + Latest / Popular Feed -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 pb-6 border-b border-[var(--border-hairline)]">
          <div>
            <h2 class="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">সর্বশেষ প্রবন্ধসমূহ</h2>
            <p class="text-sm text-[var(--text-secondary)] mt-1">স্তম্ভ, বিষয় বা কীওয়ার্ড দিয়ে মুহূর্তেই খুঁজে নিন আপনার প্রয়োজনীয় লেখা।</p>
          </div>

          <form id="home-filter-form" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full md:w-auto md:min-w-[540px]">
            <label class="relative block">
              <span class="sr-only">অনুসন্ধান</span>
              <input
                type="search"
                id="home-search-input"
                placeholder="শিরোনাম বা বিষয় লিখুন..."
                class="w-full h-10 pl-3.5 pr-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] outline-none"
              />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none">${icons.search('w-4 h-4')}</span>
            </label>

            <label class="block">
              <span class="sr-only">স্তম্ভ নির্বাচন</span>
              <select
                id="home-pillar-filter"
                class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                <option value="">সকল স্তম্ভ</option>
                ${pillars.map((p) => `<option value="${escapeHtml(p.slug)}">${escapeHtml(p.nameBn)}</option>`).join('')}
              </select>
            </label>

            <div class="relative">
              <button
                type="button"
                id="topic-picker-btn"
                class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] flex items-center justify-between gap-2 cursor-pointer"
                aria-expanded="false"
                aria-haspopup="listbox"
              >
                <span id="topic-picker-label" class="truncate">সকল বিষয়</span>
                ${icons.chevronDown('w-4 h-4 text-[var(--text-muted)] shrink-0')}
              </button>
              <div
                id="topic-picker-menu"
                class="hidden absolute right-0 mt-1.5 w-72 max-w-[90vw] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-xl z-30 p-2"
              >
                <input
                  type="text"
                  id="topic-picker-search"
                  placeholder="বিষয় খুঁজুন..."
                  class="w-full h-9 px-3 mb-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)] text-sm outline-none focus:border-[var(--accent)]"
                />
                <div id="topic-picker-list" class="max-h-60 overflow-y-auto space-y-0.5" role="listbox"></div>
              </div>
            </div>
          </form>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <!-- Main Latest Grid -->
          <div class="lg:col-span-8">
            <div class="flex items-center justify-between mb-5">
              <span id="home-result-count" class="text-xs text-[var(--text-muted)] tabular-nums">
                মোট ${toBnDigits(allPublished.length)}টি প্রকাশিত প্রবন্ধ
              </span>
              <button
                type="button"
                id="home-filter-reset"
                class="hidden text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                ফিল্টার মুছুন
              </button>
            </div>
            <div id="home-articles-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-x-7 gap-y-10">
              ${allPublished.slice(0, 6).map((post) => renderArticleCard(post)).join('')}
            </div>
            <div id="home-load-more-wrap" class="mt-10 text-center ${allPublished.length > 6 ? '' : 'hidden'}">
              <button
                type="button"
                id="home-load-more"
                class="px-6 py-2.5 rounded-lg border border-[var(--border-strong)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              >
                আরও প্রবন্ধ দেখুন
              </button>
            </div>
          </div>

          <!-- Right Editorial Rail: Popular + Key Pillars Summary -->
          <aside class="lg:col-span-4 lg:border-l lg:border-[var(--border-hairline)] lg:pl-9">
            <div class="mb-10">
              <h3 class="font-editorial text-xl font-semibold text-[var(--text-primary)] pb-3 border-b border-[var(--border-strong)] mb-2">
                জনপ্রিয় পাঠ
              </h3>
              <div>
                ${popular.map((p, idx) => renderCompactPostRow(p, idx + 1)).join('')}
              </div>
            </div>

            <div class="pt-6 border-t border-[var(--border-hairline)]">
              <h3 class="font-editorial text-xl font-semibold text-[var(--text-primary)] mb-3">
                প্রধান বিষয়সমূহ
              </h3>
              <ul class="space-y-2.5 text-sm">
                ${activeTopicsWithPosts
                  .slice(0, 8)
                  .map(
                    (t) => `
                  <li class="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)] last:border-b-0">
                    <a href="/topic/${escapeHtml(t.slug)}" data-link class="text-[var(--text-secondary)] hover:text-[var(--accent-text)] transition-colors truncate">${escapeHtml(t.nameBn)}</a>
                    <span class="text-xs tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(getPostCountByTopic(t.id))}</span>
                  </li>`,
                  )
                  .join('')}
              </ul>
              <a href="/pillars" data-link class="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline">
                সব স্তম্ভ ও বিষয় দেখুন ${icons.arrowRight('w-4 h-4')}
              </a>
            </div>
          </aside>
        </div>
      </section>

      <!-- 4. Curated Reading Lists / Series (পাঠ-তালিকা) -->
      <section class="border-y border-[var(--border-hairline)] bg-[var(--bg-reading)]" aria-label="পাঠ-তালিকাসমূহ">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div class="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p class="text-xs font-medium text-[var(--accent-text)] mb-1.5">সাজানো পাঠক্রম ও সিরিজ</p>
              <h2 class="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">পাঠ-তালিকাসমূহ</h2>
              <p class="text-sm text-[var(--text-secondary)] mt-1 max-w-xl">একই বিষয়ের প্রবন্ধগুলো ধারাবাহিকভাবে পড়ার জন্য নির্বাচিত তালিকা—একটি শেষ করেই পরের পর্বটি সহজেই খুঁজে নিন।</p>
            </div>
            <a href="/lists" data-link class="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap">
              <span>সব তালিকা দেখুন</span>
              ${icons.arrowRight('w-4 h-4')}
            </a>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
            ${READING_LISTS.map((list) => {
              const posts = list.postSlugs
                .map((slug) => getPostBySlug(slug, false))
                .filter((p): p is NonNullable<typeof p> => Boolean(p));
              const totalMinutes = posts.reduce((acc, p) => acc + p.readingMinutes, 0);
              return `
                <article class="flex flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-6 transition-colors hover:border-[var(--border-strong)]">
                  <div class="flex items-center justify-between gap-2 text-xs mb-2.5">
                    <span class="inline-flex items-center gap-1.5 text-[var(--accent-text)] font-medium">
                      ${icons.layers('w-3.5 h-3.5')}
                      <span>${toBnDigits(posts.length)} পর্ব</span>
                    </span>
                    <span class="tabular-nums text-[var(--text-muted)]">প্রায় ${toBnDigits(totalMinutes)} মিনিট পাঠ</span>
                  </div>
                  <h3 class="font-editorial text-xl font-bold leading-snug text-[var(--text-primary)] mb-2">
                    <a href="/lists/${escapeHtml(list.slug)}" data-link class="hover:text-[var(--accent-text)] transition-colors">${escapeHtml(list.titleBn)}</a>
                  </h3>
                  <p class="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2 mb-5">
                    ${escapeHtml(list.descriptionBn)}
                  </p>
                  <div class="mt-auto pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                    <span class="text-[var(--text-muted)] truncate max-w-[65%]">${posts[0] ? escapeHtml(posts[0].title) : ''}</span>
                    <a href="/lists/${escapeHtml(list.slug)}" data-link class="text-[var(--accent-text)] font-medium hover:underline whitespace-nowrap shrink-0">দেখুন →</a>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      </section>


      <!-- 4B. Writers directory inspired by author-first editorial archives -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 border-b border-[var(--border-hairline)]" aria-label="লেখক ও অবদানকারী">
        <div class="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <p class="text-xs font-medium text-[var(--accent-text)] mb-1.5">লেখক পরিচিতি</p>
            <h2 class="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">লেখক ও অবদানকারী</h2>
            <p class="text-sm text-[var(--text-secondary)] mt-1">লেখকভিত্তিক সব প্রকাশিত লেখা এক জায়গায় খুঁজে নিন।</p>
          </div>
          <a href="/writers" data-link class="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap">
            সব লেখক দেখুন →
          </a>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${writers.map((writer) => \`
            <a href="/writer/${encodeURIComponent(writer.name)}" data-link class="group flex items-center gap-4 p-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-soft)] transition-all">
              <span class="w-12 h-12 rounded-full grid place-items-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--glass-border)] font-editorial text-lg font-bold">${escapeHtml(getWriterMonogram(writer.name))}</span>
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-text)] truncate">${escapeHtml(writer.name)}</span>
                <span class="block mt-1 text-xs text-[var(--text-muted)] tabular-nums">${toBnDigits(writer.postCount)}টি প্রকাশিত লেখা</span>
              </span>
              <span class="text-xs text-[var(--accent-text)]">→</span>
            </a>
          \`).join('')}
          ${writers.length === 0 ? '<p class="text-sm text-[var(--text-muted)]">প্রথম লেখা প্রকাশিত হলে লেখক তালিকা এখানে দেখা যাবে।</p>' : ''}
        </div>
      </section>

      <!-- 5. Pillar-by-Pillar Text-First Category Grid with Live Piece Counts -->
      <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16" aria-label="স্তম্ভভিত্তিক সূচি">
        <div class="flex flex-wrap items-end justify-between gap-4 mb-8 pb-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 class="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">স্তম্ভভিত্তিক সূচি</h2>
            <p class="text-sm text-[var(--text-secondary)] mt-1">১২টি মূল জ্ঞানস্তম্ভ—প্রতিটিতে প্রকাশিত লেখার সংখ্যা ও সর্বশেষ প্রবন্ধ এক নজরে।</p>
          </div>
          <a href="/pillars" data-link class="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap">
            <span>সম্পূর্ণ স্তম্ভসূচি</span>
            ${icons.arrowRight('w-4 h-4')}
          </a>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          ${pillars
            .map((pillar) => {
              const pCount = getPostCountByPillar(pillar.id);
              const latestInPillar = allPublished.find((post) => post.pillarId === pillar.id);
              return `
                <div class="flex flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 transition-colors hover:border-[var(--border-strong)]">
                  <div class="flex items-start justify-between gap-3 pb-3.5 mb-3.5 border-b border-[var(--border-hairline)]">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-8 h-8 rounded-lg bg-[var(--bg-surface)] text-[var(--accent-text)] inline-flex items-center justify-center shrink-0">
                        ${getPillarIcon(pillar.slug, 'w-4 h-4')}
                      </span>
                      <div class="min-w-0">
                        <h3 class="text-sm font-semibold text-[var(--text-primary)] truncate leading-snug py-0.5">
                          <a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="hover:text-[var(--accent-text)] transition-colors">${escapeHtml(pillar.nameBn)}</a>
                        </h3>
                        <span class="text-xs tabular-nums text-[var(--text-muted)]">${toBnDigits(pCount)}টি লেখা</span>
                      </div>
                    </div>
                    <a href="/pillar/${escapeHtml(pillar.slug)}" data-link class="text-xs font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0 pt-1">সব দেখুন →</a>
                  </div>
                  ${
                    latestInPillar
                      ? `
                        <article class="flex-1 flex flex-col">
                          <div class="flex items-center justify-between gap-2 text-xs mb-1.5">
                            <span class="tabular-nums text-[var(--text-muted)]">${toBnDigits(latestInPillar.readingMinutes)} মিনিট পাঠ</span>
                            <button
                              type="button"
                              data-bookmark-toggle="${escapeHtml(latestInPillar.id)}"
                              aria-label="${isBookmarked(latestInPillar.id) ? 'সংরক্ষণ থেকে সরান' : 'পরে পড়ার জন্য সংরক্ষণ করুন'}"
                              class="p-1 -mr-1 rounded-md text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer"
                            >
                              ${isBookmarked(latestInPillar.id) ? icons.bookmarkFill('w-3.5 h-3.5 text-[var(--accent-text)]') : icons.bookmark('w-3.5 h-3.5')}
                            </button>
                          </div>
                          <h4 class="font-editorial text-lg font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors mb-2">
                            <a href="/post/${escapeHtml(latestInPillar.slug)}" data-link>${escapeHtml(latestInPillar.title)}</a>
                          </h4>
                          <p class="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2 mb-4">
                            ${escapeHtml(latestInPillar.summary)}
                          </p>
                          <div class="mt-auto pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                            <span class="truncate tabular-nums">${escapeHtml(latestInPillar.authorName)} · ${escapeHtml(formatDhakaDate(latestInPillar.publishedAt))}</span>
                            <a href="/post/${escapeHtml(latestInPillar.slug)}" data-link class="text-[var(--accent-text)] font-medium hover:underline whitespace-nowrap shrink-0">পড়ুন →</a>
                          </div>
                        </article>`
                      : `<p class="text-xs text-[var(--text-muted)] py-4 leading-relaxed">${escapeHtml(pillar.description)}</p>`
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </section>

      <!-- 6. Reader Retention: Newsletter Subscription & RSS Feed -->
      <section class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6" aria-label="নিউজলেটার ও RSS ফিড">
        <div class="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-reading)] p-6 sm:p-10">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div class="md:col-span-6">
              <div class="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-text)] mb-2">
                ${icons.mail('w-4 h-4')}
                <span>নতুন লেখা সরাসরি আপনার ইনবক্সে</span>
              </div>
              <h2 class="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-snug mb-2">
                ইমেইলে নতুন লেখা পান
              </h2>
              <p class="text-sm text-[var(--text-secondary)] leading-relaxed">
                কোনো বিজ্ঞাপন বা অপ্রয়োজনীয় বার্তা নয়—নতুন দীর্ঘ প্রবন্ধ বা পাঠ-তালিকা প্রকাশিত হলে সংক্ষেপে জানানো হবে। চাইলে RSS ফিডের মাধ্যমেও অনুসরণ করতে পারেন।
              </p>
            </div>
            <div class="md:col-span-6 space-y-3">
              <form id="home-newsletter-form" class="flex flex-col sm:flex-row gap-2.5" novalidate>
                <label class="flex-1">
                  <span class="sr-only">আপনার ইমেইল ঠিকানা</span>
                  <input
                    type="email"
                    id="home-newsletter-email"
                    required
                    placeholder="আপনার ইমেইল ঠিকানা লিখুন..."
                    class="w-full h-11 px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <button
                  type="submit"
                  class="h-11 px-5 rounded-xl bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer shrink-0"
                >
                  সাবস্ক্রাইব করুন
                </button>
              </form>
              <div id="home-newsletter-status" class="hidden text-xs font-medium"></div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--text-muted)]">
                <span>ইমেইল ঠিকানা নিরাপদে সাবস্ক্রিপশন তালিকায় জমা হয়।</span>
                <button
                  type="button"
                  data-rss-download
                  class="inline-flex items-center gap-1.5 text-[var(--accent-text)] font-medium hover:underline cursor-pointer"
                >
                  ${icons.rss('w-3.5 h-3.5')}
                  <span>Articles RSS ফিড ডাউনলোড</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

export function bindHomePageEvents(): void {
  const searchInput = document.getElementById('home-search-input') as HTMLInputElement | null;
  const pillarSelect = document.getElementById('home-pillar-filter') as HTMLSelectElement | null;
  const topicBtn = document.getElementById('topic-picker-btn');
  const topicLabel = document.getElementById('topic-picker-label');
  const topicMenu = document.getElementById('topic-picker-menu');
  const topicSearch = document.getElementById('topic-picker-search') as HTMLInputElement | null;
  const topicList = document.getElementById('topic-picker-list');
  const grid = document.getElementById('home-articles-grid');
  const countEl = document.getElementById('home-result-count');
  const resetBtn = document.getElementById('home-filter-reset');
  const loadMoreWrap = document.getElementById('home-load-more-wrap');
  const loadMoreBtn = document.getElementById('home-load-more');
  const filterForm = document.getElementById('home-filter-form');

  const newsletterForm = document.getElementById('home-newsletter-form') as HTMLFormElement | null;
  const newsletterEmail = document.getElementById('home-newsletter-email') as HTMLInputElement | null;
  const newsletterStatus = document.getElementById('home-newsletter-status');
  newsletterForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = (newsletterEmail?.value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      if (newsletterStatus) {
        newsletterStatus.className = 'text-xs font-medium text-[var(--status-error)]';
        newsletterStatus.textContent = 'সঠিক ইমেইল ঠিকানা লিখুন।';
      }
      newsletterEmail?.focus();
      return;
    }
    const button = newsletterForm.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'যোগ করা হচ্ছে…'; }
    try {
      const result = await subscribeToNewsletter(value, 'homepage');
      if (newsletterStatus) {
        newsletterStatus.className = 'text-xs font-medium text-[var(--status-success)]';
        newsletterStatus.textContent = result.alreadySubscribed
          ? 'এই ইমেইলটি আগে থেকেই তালিকায় আছে।'
          : 'ধন্যবাদ! নতুন লেখা প্রকাশিত হলে আপনাকে জানানো হবে।';
      }
      newsletterForm.reset();
    } catch (error) {
      if (newsletterStatus) {
        newsletterStatus.className = 'text-xs font-medium text-[var(--status-error)]';
        newsletterStatus.textContent = error instanceof Error ? error.message : 'সাবস্ক্রিপশন যোগ করা যায়নি। আবার চেষ্টা করুন।';
      }
    } finally {
      if (button) { button.disabled = false; button.textContent = 'সাবস্ক্রাইব করুন'; }
    }
  });

  if (!grid || !searchInput || !pillarSelect) return;

  let selectedTopicSlug = '';
  let visibleCount = 6;

  const getAvailableTopics = (term = '') => {
    const db = getDb();
    const pillarSlug = pillarSelect.value;
    const pillar = pillarSlug ? db.pillars.find((p) => p.slug === pillarSlug) : undefined;
    const norm = normalizeBn(term);
    return db.topics
      .filter((t) => {
        if (!t.isActive) return false;
        if (pillar && t.pillarId !== pillar.id) return false;
        // Hide empty topics per spec unless showEmptyTopicsInNav is enabled
        if (!db.settings.showEmptyTopicsInNav && getPostCountByTopic(t.id) === 0) return false;
        if (!norm) return true;
        return normalizeBn(t.nameBn).includes(norm) || normalizeBn(t.nameEn).includes(norm);
      })
      .sort((a, b) => getPostCountByTopic(b.id) - getPostCountByTopic(a.id));
  };

  const renderTopicOptions = () => {
    if (!topicList) return;
    const items = getAvailableTopics(topicSearch?.value || '');
    const allOpt = `
      <button type="button" data-topic-slug="" data-topic-name="সকল বিষয়" class="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-[var(--bg-surface)] flex items-center justify-between ${!selectedTopicSlug ? 'text-[var(--accent-text)] font-medium bg-[var(--accent-soft)]' : 'text-[var(--text-primary)]'} cursor-pointer">
        <span>সকল বিষয়</span>
      </button>
    `;
    const rows = items
      .map((t) => {
        const cnt = getPostCountByTopic(t.id);
        const active = selectedTopicSlug === t.slug;
        return `
          <button type="button" data-topic-slug="${escapeHtml(t.slug)}" data-topic-name="${escapeHtml(t.nameBn)}" class="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-[var(--bg-surface)] flex items-center justify-between gap-2 ${active ? 'text-[var(--accent-text)] font-medium bg-[var(--accent-soft)]' : 'text-[var(--text-primary)]'} cursor-pointer">
            <span class="truncate">${escapeHtml(t.nameBn)}</span>
            <span class="text-xs tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(cnt)}</span>
          </button>
        `;
      })
      .join('');
    topicList.innerHTML = allOpt + (rows || `<p class="px-3 py-2 text-xs text-[var(--text-muted)]">কোনো সক্রিয় বিষয় পাওয়া যায়নি।</p>`);

    topicList.querySelectorAll<HTMLButtonElement>('[data-topic-slug]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTopicSlug = btn.dataset.topicSlug || '';
        if (topicLabel) topicLabel.textContent = btn.dataset.topicName || 'সকল বিষয়';
        topicMenu?.classList.add('hidden');
        topicBtn?.setAttribute('aria-expanded', 'false');
        visibleCount = 6;
        renderResults();
      });
    });
  };

  const renderResults = () => {
    const q = searchInput.value.trim();
    const pillarSlug = pillarSelect.value;
    const matches = searchPublishedPosts({ q, pillarSlug, topicSlug: selectedTopicSlug, sort: 'latest' });

    const hasFilters = Boolean(q || pillarSlug || selectedTopicSlug);
    resetBtn?.classList.toggle('hidden', !hasFilters);

    if (countEl) {
      countEl.textContent = hasFilters
        ? `${toBnDigits(matches.length)}টি প্রবন্ধ পাওয়া গেছে`
        : `মোট ${toBnDigits(matches.length)}টি প্রকাশিত প্রবন্ধ`;
    }

    if (matches.length === 0) {
      grid.className = 'block';
      grid.innerHTML = renderEmptyState(
        'কোনো প্রবন্ধ পাওয়া যায়নি',
        'অন্য কোনো কীওয়ার্ড চেষ্টা করুন অথবা স্তম্ভ ও বিষয় ফিল্টার পরিষ্কার করুন।',
        `<button type="button" id="empty-reset-btn" class="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium cursor-pointer">সব প্রবন্ধ দেখুন</button>`,
      );
      loadMoreWrap?.classList.add('hidden');
      document.getElementById('empty-reset-btn')?.addEventListener('click', resetAll);
      return;
    }

    grid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-x-7 gap-y-10';
    grid.innerHTML = matches.slice(0, visibleCount).map((post) => renderArticleCard(post)).join('');
    loadMoreWrap?.classList.toggle('hidden', matches.length <= visibleCount);
  };

  const resetAll = () => {
    searchInput.value = '';
    pillarSelect.value = '';
    selectedTopicSlug = '';
    if (topicLabel) topicLabel.textContent = 'সকল বিষয়';
    if (topicSearch) topicSearch.value = '';
    visibleCount = 6;
    renderTopicOptions();
    renderResults();
  };

  filterForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    renderResults();
  });

  searchInput.addEventListener('input', () => {
    visibleCount = 6;
    renderResults();
  });

  pillarSelect.addEventListener('change', () => {
    selectedTopicSlug = '';
    if (topicLabel) topicLabel.textContent = 'সকল বিষয়';
    visibleCount = 6;
    renderTopicOptions();
    renderResults();
  });

  topicBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = topicMenu?.classList.contains('hidden');
    if (isHidden) {
      renderTopicOptions();
      topicMenu?.classList.remove('hidden');
      topicBtn.setAttribute('aria-expanded', 'true');
      topicSearch?.focus();
    } else {
      topicMenu?.classList.add('hidden');
      topicBtn.setAttribute('aria-expanded', 'false');
    }
  });

  topicSearch?.addEventListener('input', renderTopicOptions);
  document.addEventListener('click', (e) => {
    if (!topicMenu || !topicBtn) return;
    if (!topicMenu.contains(e.target as Node) && !topicBtn.contains(e.target as Node)) {
      topicMenu.classList.add('hidden');
      topicBtn.setAttribute('aria-expanded', 'false');
    }
  });

  resetBtn?.addEventListener('click', resetAll);
  loadMoreBtn?.addEventListener('click', () => {
    visibleCount += 6;
    renderResults();
  });

  // Newsletter subscription form (client-side local persistence with honest confirmation)
  const newsletterForm = document.getElementById('home-newsletter-form') as HTMLFormElement | null;
  const newsletterEmail = document.getElementById('home-newsletter-email') as HTMLInputElement | null;
  const newsletterStatus = document.getElementById('home-newsletter-status');
  const NEWSLETTER_KEY = 'porishor_newsletter_emails_v1';

  newsletterForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = (newsletterEmail?.value || '').trim().toLowerCase();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
    if (!valid) {
      if (newsletterStatus) {
        newsletterStatus.className = 'text-xs font-medium text-[var(--status-error)]';
        newsletterStatus.textContent = 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।';
      }
      newsletterEmail?.focus();
      return;
    }

    try {
      const existingRaw = localStorage.getItem(NEWSLETTER_KEY);
      const list: string[] = existingRaw ? JSON.parse(existingRaw) : [];
      if (!list.includes(raw)) {
        list.push(raw);
        localStorage.setItem(NEWSLETTER_KEY, JSON.stringify(list));
      }
    } catch {
      // Storage unavailable
    }

    if (newsletterStatus) {
      newsletterStatus.className = 'text-xs font-medium text-[var(--status-success)]';
      newsletterStatus.textContent = `ধন্যবাদ! “${raw}” ঠিকানাটি স্থানীয় তালিকায় যুক্ত হয়েছে।`;
    }
    if (newsletterEmail) newsletterEmail.value = '';
    showToast('নিউজলেটারে যুক্ত হওয়ার জন্য ধন্যবাদ।', 'success');
  });

  renderTopicOptions();
  // Quick helper read so TypeScript keeps helpers imported cleanly if needed
  void getTopicById;
  void renderPostMeta;
}
