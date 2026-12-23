import {
  getActivePillars,
  getBookmarks,
  getDb,
  getPostCountByPillar,
  getPostCountByTopic,
  getTheme,
  subscribeToNewsletter,
} from '../services/dataStore';
import type { AdminDistrict, AdminDivision, CountryEntry } from '../data/worldTypes';
import { CONTINENTS, getCountriesByContinent, getWorldStats } from '../data/worldGeo';
import { escapeHtml, normalizeBn, toBnDigits } from '../utils/format';
import { getPillarIcon, icons } from './icons';
import { startGoogleReaderSignIn, signOutGoogleReader } from '../services/googleReaderAuth';
import { sendReaderEmailOtp, verifyReaderEmailOtp, signOutSupabase } from '../services/supabaseClient';
import { showToast } from './ui';
import {
  DARK_THEME_OPTIONS,
  LIGHT_THEME_OPTIONS,
  READER_FONT_OPTIONS,
  READER_LINE_HEIGHT_OPTIONS,
  type ReaderFont,
  type ReaderLineHeight,
  type ReaderTheme,
  clearPendingOtp,
  createPendingOtp,
  getPendingOtp,
  getReaderInitial,
  getReaderPrefs,
  getSignedInReader,
  resetReaderPrefs,
  saveReaderPrefs,
  signOutReader,
  saveSignedInReader,
} from '../services/readerPrefs';


function renderBrandLogo(extraClass = ''): string {
  return `
    <span class="porishor-brand ${extraClass}">
      <img class="porishor-brand-mark" src="/porishor-mark.svg" alt="" aria-hidden="true" />
      <span class="porishor-brand-name">${escapeHtml(getDb().settings.siteName || 'পরিসর')}</span>
    </span>`;
}

/** Convert ISO 3166-1 alpha-2 code to Unicode flag emoji (fallback globe for Antarctica/non-alpha) */
function isoToFlag(iso: string): string {
  const code = (iso || '').toUpperCase();
  if (code === 'AQ' || !/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(
    0x1f1e6 + code.charCodeAt(0) - 65,
    0x1f1e6 + code.charCodeAt(1) - 65,
  );
}

const CONTINENT_SHORTCUTS: Record<string, string[]> = {
  asia: ['BD', 'IN', 'JP'],
  europe: ['GB', 'DE', 'FR'],
  africa: ['EG', 'MA', 'TN'],
  'north-america': ['US', 'CA', 'MX'],
  'south-america': ['BR', 'AR', 'CL'],
  oceania: ['AU', 'NZ'],
  antarctica: ['AQ'],
};

function getPostCountForCountry(country: CountryEntry): number {
  const { posts } = getDb();
  const keys = [country.nameBn, country.nameEn, country.capitalBn]
    .filter(Boolean)
    .map((k) => normalizeBn(k));
  if (keys.length === 0) return 0;
  return posts.filter((p) => {
    if (p.status !== 'published') return false;
    const hay = normalizeBn(`${p.title} ${p.summary} ${p.bodyHtml}`);
    return keys.some((k) => k.length >= 2 && hay.includes(k));
  }).length;
}

/**
 * Sticky 3-Zone Editorial Top Bar (Liquid-Glass strictly on chrome):
 * [Brand wordmark, 1 line] — [মূলপাতা | বিশ্ব ও দেশ ▾ | স্তম্ভসমূহ ▾ | সংরক্ষিত | যোগাযোগ] — [অনুসন্ধান]
 */
export function renderHeader(currentPath: string): string {
  const { settings, topics } = getDb();
  const pillars = getActivePillars();
  const bookmarkCount = getBookmarks().length;
  const isActive = (prefix: string) =>
    prefix === '/' ? currentPath === '/' : currentPath.startsWith(prefix);

  const linkCls = (active: boolean) =>
    `inline-flex items-center h-10 whitespace-nowrap shrink-0 text-sm font-medium leading-none transition-colors border-b-2 ${
      active
        ? 'text-[var(--text-primary)] border-[var(--accent)]'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-transparent hover:border-[var(--border-strong)]'
    }`;

  const firstPillar = pillars[0];
  const firstContinent = CONTINENTS[0];
  const firstContinentCountries = firstContinent ? getCountriesByContinent(firstContinent.id) : [];
  const firstCountryIso = firstContinentCountries[0]?.iso || 'BD';
  const worldStats = getWorldStats();

  return `
    <div id="top-utility-header" class="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/55">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-3">
        <span class="hidden sm:inline text-[11px] text-[var(--text-muted)] whitespace-nowrap">অনুসন্ধান · পাঠক সেটিংস</span>
                <!-- Expandable Pill Search Bar (replaces Zone 2 smoothly on desktop, overlays cleanly on mobile) -->
        <form id="nav-expand-search-wrap" role="search" class="hidden flex-1 min-w-0 max-w-2xl nav-search-pill-enter">
          <div class="nav-search-pill h-10 rounded-full flex items-center gap-2 pl-4 pr-1.5">
            <span class="text-[var(--text-muted)] shrink-0">${icons.search('w-4 h-4')}</span>
            <input
              type="search"
              id="nav-expand-search-input"
              placeholder="প্রবন্ধ, বিষয়, লেখক বা দেশ খুঁজুন..."
              aria-label="প্রবন্ধ অনুসন্ধান"
              class="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
            <button
              type="submit"
              class="hidden sm:inline-flex items-center px-3 h-7 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer shrink-0"
            >
              খুঁজুন
            </button>
            <button
              type="button"
              id="nav-expand-search-close"
              aria-label="অনুসন্ধান বন্ধ করুন"
              title="বন্ধ করুন (Esc)"
              class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              ${icons.x('w-4 h-4')}
            </button>
          </div>
        </form>
                <!-- Search, reader settings and profile controls; this utility row scrolls away. -->
        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <!-- Expandable Search Trigger -->
          <button
            type="button"
            id="nav-search-toggle"
            aria-label="অনুসন্ধান খুলুন"
            title="অনুসন্ধান"
            class="w-9 h-9 rounded-full border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/80 dark:hover:bg-white/12 transition-all inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            ${icons.search('w-4 h-4')}
          </button>

          <!-- Reader Settings (Aa) Button + Glass Popover -->
          <div id="nav-reader-wrap" class="relative shrink-0">
            <button
              type="button"
              id="nav-reader-btn"
              aria-expanded="false"
              aria-haspopup="true"
              aria-controls="nav-reader-popover"
              aria-label="পড়ার সেটিংস"
              title="পড়ার সেটিংস (থিম, ফন্ট ও সাইজ)"
              class="h-9 px-2.5 rounded-full border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.06] text-[var(--text-primary)] hover:bg-white/80 dark:hover:bg-white/12 transition-all inline-flex items-center justify-center text-sm font-semibold font-editorial tracking-tight cursor-pointer shrink-0"
            >
              Aa
            </button>
            <div
              id="nav-reader-popover"
              class="hidden absolute right-0 top-full mt-2.5 w-[312px] sm:w-[348px] max-h-[82vh] overflow-y-auto subtle-scroll liquid-popover p-4 sm:p-[18px] z-50 dropdown-panel-enter"
              role="dialog"
              aria-label="পড়ার সেটিংস"
            >
              ${renderReaderPopoverContent()}
            </div>
          </div>

          <!-- Profile / Passwordless Sign-in Button + Glass Popover -->
          <div id="nav-auth-wrap" class="relative shrink-0">
            <button
              type="button"
              id="nav-auth-btn"
              aria-expanded="false"
              aria-haspopup="true"
              aria-controls="nav-auth-popover"
              aria-label="পাঠক অ্যাকাউন্ট"
              title="প্রবেশ করুন / অ্যাকাউন্ট"
              class="w-9 h-9 rounded-full border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/80 dark:hover:bg-white/12 transition-all inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              ${renderAuthButtonInner()}
            </button>
            <div
              id="nav-auth-popover"
              class="hidden absolute right-0 top-full mt-2.5 w-[300px] sm:w-[320px] liquid-popover p-4 z-50 dropdown-panel-enter"
              role="dialog"
              aria-label="পাঠক প্রবেশ ও অ্যাকাউন্ট"
            >
              ${renderAuthPopoverContent()}
            </div>
          </div>


        </div>
      </div>
    </div>
    <header class="sticky top-0 z-40 liquid-navbar">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8 relative">
        <!-- Zone 1: Single-line Brand Wordmark -->
        <a href="/" data-link class="whitespace-nowrap shrink-0" aria-label="পরিসর — মূলপাতা">${renderBrandLogo("porishor-brand-header")}</a>

        <!-- Zone 2: 5 Concise Single-Line Navigation Links (all direct flex children for exact vertical alignment) -->
        <nav id="nav-center-links" aria-label="প্রধান নেভিগেশন" class="hidden md:flex items-center gap-3 lg:gap-4 h-full">
          <a href="/" data-link data-nav-item data-route-active="${isActive('/') ? 'true' : 'false'}" class="${linkCls(isActive('/'))}"><span>${icons.home('w-3.5 h-3.5')}</span><span>মূলপাতা</span></a>

          <!-- 1. বিশ্ব ও দেশ Dropdown Trigger (opens on hover & click) -->
          <button
            type="button"
            id="nav-world-btn"
            data-nav-item
            data-route-active="${isActive('/world') ? 'true' : 'false'}"
            aria-expanded="false"
            aria-haspopup="true"
            aria-controls="nav-world-dropdown"
            class="gap-1 cursor-pointer bg-transparent p-0 ${linkCls(isActive('/world'))}"
          >
            <span>${icons.globe('w-3.5 h-3.5')}</span><span>বিশ্ব ও দেশ</span>
            <span id="nav-world-chevron" class="inline-flex items-center justify-center shrink-0 transition-transform duration-200">${icons.chevronDown('w-3.5 h-3.5')}</span>
          </button>

          <!-- 2. স্তম্ভসমূহ Dropdown Trigger (opens on hover & click) -->
          <button
            type="button"
            id="nav-pillars-btn"
            data-nav-item
            data-route-active="${isActive('/pillar') ? 'true' : 'false'}"
            aria-expanded="false"
            aria-haspopup="true"
            aria-controls="nav-pillars-dropdown"
            class="gap-1 cursor-pointer bg-transparent p-0 ${linkCls(isActive('/pillar'))}"
          >
            <span>${icons.bookOpen('w-3.5 h-3.5')}</span><span>স্তম্ভসমূহ</span>
            <span id="nav-pillars-chevron" class="inline-flex items-center justify-center shrink-0 transition-transform duration-200">${icons.chevronDown('w-3.5 h-3.5')}</span>
          </button>

          <a href="/listen" data-link data-nav-item data-route-active="${isActive('/listen') ? 'true' : 'false'}" class="${linkCls(isActive('/listen'))} gap-1.5"><span>${icons.headphones('w-3.5 h-3.5')}</span><span>শুনুন</span></a>
          <a href="/archives" data-link data-nav-item data-route-active="${isActive('/archives') ? 'true' : 'false'}" class="${linkCls(isActive('/archives'))} gap-1.5 max-lg:hidden"><span>${icons.archive('w-3.5 h-3.5')}</span><span>আর্কাইভ</span></a>
          <a href="/writers" data-link data-nav-item data-route-active="${isActive('/writers') || isActive('/writer') ? 'true' : 'false'}" class="${linkCls(isActive('/writers') || isActive('/writer'))} gap-1.5 max-lg:hidden"><span>${icons.users('w-3.5 h-3.5')}</span><span>লেখক</span></a>
          <a href="/collections" data-link data-nav-item data-route-active="${isActive('/collections') || isActive('/lists') ? 'true' : 'false'}" class="${linkCls(isActive('/collections') || isActive('/lists'))} gap-1.5 max-lg:hidden"><span>${icons.layers('w-3.5 h-3.5')}</span><span>পাঠ-তালিকা</span></a>
          <a href="/saved" data-link data-nav-item data-route-active="${isActive('/saved') ? 'true' : 'false'}" class="${linkCls(isActive('/saved'))} gap-1.5"><span>${icons.bookmark('w-3.5 h-3.5')}</span><span>সংরক্ষিত${bookmarkCount > 0 ? ` (${toBnDigits(bookmarkCount)})` : ''}</span></a>
          <a href="/contact" data-link data-nav-item data-route-active="${isActive('/contact') ? 'true' : 'false'}" class="${linkCls(isActive('/contact'))} gap-1.5"><span>${icons.mail('w-3.5 h-3.5')}</span><span>যোগাযোগ</span></a>
        </nav>

        <!-- Expandable Pill Search Bar (replaces Zone 2 smoothly on desktop, overlays cleanly on mobile) -->
        <form id="nav-expand-search-wrap" role="search" class="hidden flex-1 max-w-2xl mx-auto nav-search-pill-enter max-md:absolute max-md:inset-x-3 max-md:top-1/2 max-md:-translate-y-1/2 max-md:z-50 max-md:max-w-none">
          <div class="nav-search-pill h-10 rounded-full flex items-center gap-2 pl-4 pr-1.5">
            <span class="text-[var(--text-muted)] shrink-0">${icons.search('w-4 h-4')}</span>
            <input
              type="search"
              id="nav-expand-search-input"
              placeholder="প্রবন্ধ, বিষয়, লেখক বা দেশ খুঁজুন..."
              aria-label="প্রবন্ধ অনুসন্ধান"
              class="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
            <button
              type="submit"
              class="hidden sm:inline-flex items-center px-3 h-7 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer shrink-0"
            >
              খুঁজুন
            </button>
            <button
              type="button"
              id="nav-expand-search-close"
              aria-label="অনুসন্ধান বন্ধ করুন"
              title="বন্ধ করুন (Esc)"
              class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              ${icons.x('w-4 h-4')}
            </button>
          </div>
        </form>

        <!-- Zone 3: Compact Liquid Glass Utility Controls (Search, Aa Reader Settings, Profile Sign-in, Mobile Menu) -->
        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <!-- Expandable Search Trigger -->
          <button
            type="button"
            id="nav-search-toggle"
            aria-label="অনুসন্ধান খুলুন"
            title="অনুসন্ধান"
            class="w-9 h-9 rounded-full border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/80 dark:hover:bg-white/12 transition-all inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            ${icons.search('w-4 h-4')}
          </button>

          <!-- Reader Settings (Aa) Button + Glass Popover -->
          <div id="nav-reader-wrap" class="relative shrink-0">
            <button
              type="button"
              id="nav-reader-btn"
              aria-expanded="false"
              aria-haspopup="true"
              aria-controls="nav-reader-popover"
              aria-label="পড়ার সেটিংস"
              title="পড়ার সেটিংস (থিম, ফন্ট ও সাইজ)"
              class="h-9 px-2.5 rounded-full border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.06] text-[var(--text-primary)] hover:bg-white/80 dark:hover:bg-white/12 transition-all inline-flex items-center justify-center text-sm font-semibold font-editorial tracking-tight cursor-pointer shrink-0"
            >
              Aa
            </button>
            <div
              id="nav-reader-popover"
              class="hidden absolute right-0 top-full mt-2.5 w-[312px] sm:w-[348px] max-h-[82vh] overflow-y-auto subtle-scroll liquid-popover p-4 sm:p-[18px] z-50 dropdown-panel-enter"
              role="dialog"
              aria-label="পড়ার সেটিংস"
            >
              ${renderReaderPopoverContent()}
            </div>
          </div>

          <!-- Profile / Passwordless Sign-in Button + Glass Popover -->
          <div id="nav-auth-wrap" class="relative shrink-0">
            <button
              type="button"
              id="nav-auth-btn"
              aria-expanded="false"
              aria-haspopup="true"
              aria-controls="nav-auth-popover"
              aria-label="পাঠক অ্যাকাউন্ট"
              title="প্রবেশ করুন / অ্যাকাউন্ট"
              class="w-9 h-9 rounded-full border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.06] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/80 dark:hover:bg-white/12 transition-all inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              ${renderAuthButtonInner()}
            </button>
            <div
              id="nav-auth-popover"
              class="hidden absolute right-0 top-full mt-2.5 w-[300px] sm:w-[320px] liquid-popover p-4 z-50 dropdown-panel-enter"
              role="dialog"
              aria-label="পাঠক প্রবেশ ও অ্যাকাউন্ট"
            >
              ${renderAuthPopoverContent()}
            </div>
          </div>

          <button
            type="button"
            id="mobile-menu-open"
            aria-label="মেনু খুলুন"
            aria-expanded="false"
            aria-controls="mobile-drawer"
            class="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer shrink-0"
          >
            ${icons.menu('w-4 h-4')}
          </button>
        </div>

        <!-- Desktop বিশ্ব ও দেশ 3-Pane Hover Explorer (flush Apple Liquid Glass panel) -->
        <div
          id="nav-world-dropdown"
          class="hidden absolute left-4 right-4 lg:left-6 lg:right-6 top-full z-50"
          role="region"
          aria-label="বিশ্ব ভৌগোলিক ও প্রশাসনিক সূচি"
        >
          <div class="relative liquid-dropdown overflow-hidden dropdown-panel-enter">
            <button
              type="button"
              data-close-all-dd
              aria-label="মেনু বন্ধ করুন"
              title="বন্ধ করুন (Esc)"
              class="absolute top-3 right-3 z-10 w-8 h-8 rounded-full border border-white/70 dark:border-white/15 bg-white/60 dark:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/90 dark:hover:bg-white/20 shadow-sm inline-flex items-center justify-center transition-all cursor-pointer"
            >
              ${icons.x('w-4 h-4')}
            </button>
            <div class="grid grid-cols-12 h-[min(74vh,560px)] p-3 gap-3">
              <!-- Column 1: Floating Glass Card with 7 Continents -->
              <div class="col-span-3 liquid-left-card p-3 flex flex-col min-h-0">
                <div class="px-2 pb-2.5 mb-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] border-b border-black/6 dark:border-white/10 shrink-0">
                  <span class="font-medium truncate leading-snug py-0.5">${toBnDigits(worldStats.continents)} মহাদেশ · ${toBnDigits(worldStats.totalEntries)} দেশ ও অঞ্চল</span>
                  <a href="/world" data-link data-close-all-dd class="text-[var(--accent-text)] font-medium hover:underline whitespace-nowrap shrink-0">সব দেখুন</a>
                </div>
                <div class="space-y-1 overflow-y-auto subtle-scroll flex-1 min-h-0 pr-0.5" id="nav-world-continents-list">
                  ${CONTINENTS.map((c, idx) => {
                    const cnt = getCountriesByContinent(c.id).length;
                    return `
                      <button
                        type="button"
                        data-dd-continent-id="${escapeHtml(c.id)}"
                        class="liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                          idx === 0
                            ? 'active'
                            : 'text-[var(--text-primary)]'
                        }"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span class="font-mono text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(String(idx + 1).padStart(2, '0'))}</span>
                          <span class="text-sm truncate leading-snug py-0.5">${escapeHtml(c.nameBn)}</span>
                        </div>
                        <span class="inline-flex items-center gap-1 shrink-0">
                          <span class="text-xs tabular-nums text-[var(--text-muted)]">${toBnDigits(cnt)}</span>
                          <span class="liquid-arrow text-[var(--text-muted)]">${icons.chevronRight('w-3.5 h-3.5')}</span>
                        </span>
                      </button>
                    `;
                  }).join('')}
                </div>

                <div class="mt-2.5 pt-2.5 border-t border-black/6 dark:border-white/10 shrink-0 space-y-1.5">
                  <button
                    type="button"
                    id="nav-world-bd-quick"
                    class="liquid-action-pill w-full text-left flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <div class="min-w-0">
                      <div class="text-xs font-semibold truncate leading-snug py-0.5">বাংলাদেশ প্রশাসনিক সূচি</div>
                      <div class="text-[11px] opacity-80 truncate">বিভাগ, জেলা, উপজেলা ও এলাকা</div>
                    </div>
                    <span class="liquid-arrow shrink-0">${icons.chevronRight('w-3.5 h-3.5')}</span>
                  </button>
                  <a
                    href="/world?country=BD"
                    data-link
                    data-close-all-dd
                    class="liquid-action-pill flex items-center justify-end gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-text)] pr-1"
                  >
                    <span>পূর্ণ পাতায় বাংলাদেশ</span>
                    <span class="liquid-arrow">→</span>
                  </a>
                </div>
              </div>

              <!-- Column 2: Floating Countries pane in active continent -->
              <div class="col-span-4 liquid-pane-clear px-2 py-1 flex flex-col min-h-0" id="nav-world-countries-pane">
                ${firstContinent ? renderWorldCountriesPane(firstContinent.id, '', firstCountryIso) : ''}
              </div>

              <!-- Column 3: Floating Country Preview Card & Nested Dropdowns -->
              <div class="col-span-5 liquid-pane-clear px-3 py-1 overflow-y-auto subtle-scroll min-h-0" id="nav-world-detail-pane">
                ${firstCountryIso ? renderCountryDetailPane(firstCountryIso) : ''}
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop স্তম্ভসমূহ Two-Pane Hover Mega Dropdown (flush Apple Liquid Glass panel) -->
        <div
          id="nav-pillars-dropdown"
          class="hidden absolute left-4 right-4 lg:left-6 lg:right-6 top-full z-50"
          role="region"
          aria-label="১২টি স্তম্ভ ও বিষয়সমূহ"
        >
          <div class="relative liquid-dropdown overflow-hidden dropdown-panel-enter">
            <button
              type="button"
              data-close-all-dd
              aria-label="মেনু বন্ধ করুন"
              title="বন্ধ করুন (Esc)"
              class="absolute top-3 right-3 z-10 w-8 h-8 rounded-full border border-white/70 dark:border-white/15 bg-white/60 dark:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/90 dark:hover:bg-white/20 shadow-sm inline-flex items-center justify-center transition-all cursor-pointer"
            >
              ${icons.x('w-4 h-4')}
            </button>
            <div class="grid grid-cols-12 h-[min(74vh,520px)] p-3 gap-3">
              <!-- Left Pane: Floating Glass Card with 12 Pillars -->
              <div class="col-span-5 liquid-left-card p-3 flex flex-col min-h-0">
                <div class="px-2 pb-2.5 mb-2 flex items-center justify-between text-xs text-[var(--text-muted)] border-b border-black/6 dark:border-white/10 shrink-0">
                  <span class="font-medium">${toBnDigits(pillars.length)}টি জ্ঞানস্তম্ভ</span>
                  <a href="/pillars" data-link data-close-all-dd class="text-[var(--accent-text)] font-medium hover:underline">সবগুলো দেখুন</a>
                </div>
                <div class="space-y-1 overflow-y-auto subtle-scroll flex-1 min-h-0 pr-0.5" id="nav-pillars-list">
                  ${pillars
                    .map((p, idx) => {
                      const pCount = getPostCountByPillar(p.id);
                      const isFirst = idx === 0;
                      return `
                        <button
                          type="button"
                          data-dd-pillar-id="${escapeHtml(p.id)}"
                          class="liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer ${
                            isFirst
                              ? 'active'
                              : 'text-[var(--text-primary)]'
                          }"
                        >
                          <div class="flex items-center gap-2.5 min-w-0">
                            <span class="w-7 h-7 rounded-lg bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/10 inline-flex items-center justify-center text-[var(--accent-text)] shrink-0">
                              ${getPillarIcon(p.slug, 'w-3.5 h-3.5')}
                            </span>
                            <span class="text-sm truncate leading-snug py-0.5">${escapeHtml(p.nameBn)}</span>
                          </div>
                          <span class="inline-flex items-center gap-1.5 shrink-0">
                            <span class="text-xs tabular-nums ${pCount > 0 ? 'text-[var(--accent-text)] font-medium' : 'text-[var(--text-muted)]'}">${toBnDigits(pCount)}টি</span>
                            <span class="liquid-arrow text-[var(--text-muted)]">${icons.chevronRight('w-3.5 h-3.5')}</span>
                          </span>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
                <div class="mt-2.5 pt-2.5 border-t border-black/6 dark:border-white/10 shrink-0 flex items-center justify-between gap-2 px-1">
                  <a href="/lists" data-link data-close-all-dd class="liquid-action-pill inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline">
                    ${icons.layers('w-3.5 h-3.5')}
                    <span>পাঠ-তালিকা ও সিরিজ</span>
                    <span class="liquid-arrow">→</span>
                  </a>
                  <div class="flex items-center gap-3">
                    <a href="/rss.xml" download="porishor-rss.xml" type="application/rss+xml" class="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-text)]">
                      ${icons.rss('w-3.5 h-3.5')}<span>RSS ফিড</span>
                    </a>
                    <a href="/audio-rss.xml" download="porishor-audio-rss.xml" type="application/rss+xml" class="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-text)]">
                      ${icons.headphones('w-3.5 h-3.5')}<span>Audio RSS</span>
                    </a>
                  </div>
                </div>
              </div>

              <!-- Right Pane: Floating Active Pillar Topics -->
              <div class="col-span-7 px-4 py-3 overflow-y-auto subtle-scroll min-h-0 liquid-pane-clear" id="nav-pillars-topics-pane">
                ${firstPillar ? renderDropdownTopicsPane(firstPillar, topics) : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Subtle Backdrop Overlay for open desktop mega-dropdowns (outside header stacking context) -->
    <div id="nav-mega-backdrop" class="hidden fixed inset-x-0 top-16 bottom-0 z-30 bg-black/15 dark:bg-black/30 backdrop-blur-[6px]" aria-hidden="true"></div>

    <!-- Mobile Navigation Drawer (বিশ্ব ও দেশ FIRST, স্তম্ভসমূহ AFTER) -->
    <div id="mobile-drawer" class="fixed inset-0 z-50 hidden" aria-hidden="true">
      <div id="mobile-drawer-backdrop" class="absolute inset-0 bg-black/40"></div>
      <aside role="dialog" aria-modal="true" aria-label="মোবাইল নেভিগেশন" tabindex="-1" class="absolute right-0 top-0 bottom-0 w-80 max-w-[88vw] bg-[var(--bg-canvas)] border-l border-[var(--border-hairline)] p-6 flex flex-col justify-between shadow-xl overflow-y-auto subtle-scroll">
        <div>
          <div class="flex items-center justify-between pb-5 border-b border-[var(--border-hairline)]">
            ${renderBrandLogo("porishor-brand-mobile")}
            <button type="button" id="mobile-menu-close" aria-label="মেনু বন্ধ করুন" class="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer">
              ${icons.x('w-5 h-5')}
            </button>
          </div>
          <nav class="mt-5 flex flex-col gap-1" aria-label="মোবাইল নেভিগেশন">
            <a href="/" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.home('w-4 h-4 text-[var(--text-muted)]')}<span>মূলপাতা</span></a>

            <!-- Mobile 1: বিশ্ব ও দেশ Dropdown -->
            <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/40 my-1">
              <button
                type="button"
                id="mobile-world-toggle"
                aria-expanded="false"
                class="w-full px-3 py-2.5 flex items-center justify-between text-base font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <span class="flex items-center gap-3">${icons.globe('w-4 h-4 text-[var(--text-muted)]')}<span>বিশ্ব ও দেশ</span></span>
                <span id="mobile-world-chevron" class="transition-transform duration-200">${icons.chevronDown('w-4 h-4 text-[var(--text-muted)]')}</span>
              </button>
              <div id="mobile-world-list" class="hidden px-2 pb-2 space-y-1 border-t border-[var(--border-hairline)] pt-2">
                <a href="/world?country=BD" data-link class="block px-2.5 py-2 rounded-md text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-text)]">বাংলাদেশ প্রশাসনিক সূচি →</a>
                <a href="/world" data-link class="block px-2.5 py-1.5 rounded-md text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--bg-reading)]">সকল মহাদেশ ও দেশ (${toBnDigits(worldStats.totalEntries)}) →</a>
                ${CONTINENTS.map((c) => {
                  const countries = getCountriesByContinent(c.id);
                  return `
                    <details class="rounded-md bg-[var(--bg-reading)]/75 border border-[var(--border-hairline)]/70">
                      <summary class="px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer flex items-center justify-between gap-2 list-none">
                        <span class="truncate">${escapeHtml(c.nameBn)}</span>
                        <span class="tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(countries.length)}</span>
                      </summary>
                      <div class="px-2 pb-2 pt-1 border-t border-[var(--border-hairline)]/60 space-y-1 max-h-60 overflow-y-auto subtle-scroll">
                        ${countries
                          .map(
                            (country) => `
                          <details class="rounded bg-[var(--bg-canvas)]/70 border border-[var(--border-hairline)]/60">
                            <summary class="px-2 py-1.5 text-xs text-[var(--text-primary)] cursor-pointer flex items-center justify-between gap-1.5 list-none">
                              <span class="truncate">${escapeHtml(country.nameBn)}</span>
                              <span class="font-mono text-[10px] text-[var(--text-muted)] shrink-0">${escapeHtml(country.iso)}</span>
                            </summary>
                            <div class="px-2 pb-2 pt-1 border-t border-[var(--border-hairline)]/50 text-[11px] text-[var(--text-secondary)] space-y-1">
                              <div>${country.status === 'special_region' ? 'কেন্দ্র' : 'রাজধানী'}: ${escapeHtml(country.capitalBn)}</div>
                              ${
                                country.divisions && country.divisions.length > 0
                                  ? country.divisions
                                      .map(
                                        (div) => `
                                      <details class="pl-2 border-l border-[var(--border-hairline)]">
                                        <summary class="py-0.5 font-medium text-[var(--text-primary)] cursor-pointer list-none">${escapeHtml(div.nameBn)}</summary>
                                        <div class="pl-2 space-y-0.5 text-[var(--text-muted)]">
                                          ${div.districts
                                            .map(
                                              (d) =>
                                                `<a href="/search?q=${encodeURIComponent(d.nameBn)}" data-link class="block py-0.5 hover:text-[var(--accent-text)]">${escapeHtml(d.nameBn)} (${toBnDigits(d.upazilas.length)})</a>`,
                                            )
                                            .join('')}
                                        </div>
                                      </details>`,
                                      )
                                      .join('')
                                  : ''
                              }
                              <a href="/world?country=${escapeHtml(country.iso)}" data-link class="inline-block pt-1 text-[var(--accent-text)] font-medium hover:underline">পূর্ণ তথ্য দেখুন →</a>
                            </div>
                          </details>`,
                          )
                          .join('')}
                      </div>
                    </details>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Mobile 2: স্তম্ভসমূহ Dropdown (AFTER বিশ্ব ও দেশ) -->
            <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/40 my-1">
              <button
                type="button"
                id="mobile-pillars-toggle"
                aria-expanded="false"
                class="w-full px-3 py-2.5 flex items-center justify-between text-base font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <span class="flex items-center gap-3">${icons.bookOpen('w-4 h-4 text-[var(--text-muted)]')}<span>স্তম্ভসমূহ</span></span>
                <span id="mobile-pillars-chevron" class="transition-transform duration-200">${icons.chevronDown('w-4 h-4 text-[var(--text-muted)]')}</span>
              </button>
              <div id="mobile-pillars-list" class="hidden px-2 pb-2 space-y-1 border-t border-[var(--border-hairline)] pt-2">
                <a href="/pillars" data-link class="block px-2.5 py-2 rounded-md text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--bg-reading)]">সকল স্তম্ভ ও বিষয়সূচি →</a>
                ${pillars
                  .map((p) => {
                    const pTopics = topics.filter((t) => t.pillarId === p.id && t.isActive);
                    return `
                      <details class="rounded-md bg-[var(--bg-reading)]/75 border border-[var(--border-hairline)]/70">
                        <summary class="px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer flex items-center justify-between gap-2 list-none">
                          <span class="truncate">${toBnDigits(String(p.sortOrder).padStart(2, '0'))}. ${escapeHtml(p.nameBn)}</span>
                          <span class="tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(pTopics.length)}</span>
                        </summary>
                        <div class="px-2.5 pb-2 pt-1 border-t border-[var(--border-hairline)]/60 space-y-1">
                          <a href="/pillar/${escapeHtml(p.slug)}" data-link class="block py-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline">স্তম্ভ পাতায় যান →</a>
                          ${pTopics
                            .map((t) => {
                              const cnt = getPostCountByTopic(t.id);
                              return `
                                <a href="/topic/${escapeHtml(t.slug)}" data-link class="flex items-center justify-between gap-2 py-1 text-xs ${cnt > 0 ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'} hover:text-[var(--accent-text)]">
                                  <span class="truncate leading-snug py-0.5">${escapeHtml(t.nameBn)}</span>
                                  <span class="tabular-nums shrink-0 ${cnt > 0 ? 'text-[var(--accent-text)] font-medium' : 'text-[var(--text-muted)]'}">${toBnDigits(cnt)}টি</span>
                                </a>
                              `;
                            })
                            .join('')}
                        </div>
                      </details>
                    `;
                  })
                  .join('')}
              </div>
            </div>

            <a href="/listen" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.headphones('w-4 h-4 text-[var(--text-muted)]')}<span>অডিও পাঠাগার</span></a>
            <a href="/archives" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.archive('w-4 h-4 text-[var(--text-muted)]')}<span>প্রবন্ধ আর্কাইভ</span></a>
            <a href="/pillars" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.bookOpen('w-4 h-4 text-[var(--text-muted)]')}<span>সব জ্ঞানস্তম্ভ</span></a>
            <a href="/search" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.search('w-4 h-4 text-[var(--text-muted)]')}<span>অনুসন্ধান</span></a>
            <a href="/writers" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.users('w-4 h-4 text-[var(--text-muted)]')}<span>লেখক ও অবদানকারী</span></a>
            <a href="/collections" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.layers('w-4 h-4 text-[var(--text-muted)]')}<span>পাঠ-তালিকা ও সিরিজ</span></a>
            <a href="/saved" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.bookmark('w-4 h-4 text-[var(--text-muted)]')}<span>সংরক্ষিত প্রবন্ধ (${toBnDigits(bookmarkCount)})</span></a>
            <a href="/about" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.info('w-4 h-4 text-[var(--text-muted)]')}<span>আমাদের সম্পর্কে</span></a>
            <a href="/contact" data-link class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium hover:bg-[var(--bg-surface)]">${icons.mail('w-4 h-4 text-[var(--text-muted)]')}<span>যোগাযোগ ও মতামত</span></a>
          </nav>
        </div>
        <div class="pt-5 mt-5 border-t border-[var(--border-hairline)] flex flex-col gap-3">
          <button type="button" data-theme-toggle class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border-hairline)] text-sm font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
            ${getTheme() === 'dark' ? icons.sun('w-4 h-4') : icons.moon('w-4 h-4')}
            <span>${getTheme() === 'dark' ? 'হালকা থিম' : 'ডার্ক থিম'}</span>
          </button>
          <a href="/admin" data-link class="text-center text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] py-1">সম্পাদক প্যানেল</a>
        </div>
      </aside>
    </div>
  `;
}

function ddDistrictMatches(d: AdminDistrict, norm: string): boolean {
  if (!norm) return true;
  if (normalizeBn(d.nameBn).includes(norm) || normalizeBn(d.nameEn).includes(norm)) return true;
  if (d.cities?.some((c) => normalizeBn(c).includes(norm))) return true;
  if (d.upazilas.some((u) => normalizeBn(u).includes(norm))) return true;
  if (
    d.localities?.some(
      (g) =>
        normalizeBn(g.upazilaOrArea).includes(norm) ||
        g.items.some((i) => normalizeBn(i).includes(norm)),
    )
  ) {
    return true;
  }
  return false;
}

function ddDivisionMatches(div: AdminDivision, norm: string): boolean {
  if (!norm) return true;
  if (normalizeBn(div.nameBn).includes(norm) || normalizeBn(div.nameEn).includes(norm)) return true;
  if (div.hqCity && normalizeBn(div.hqCity).includes(norm)) return true;
  return div.districts.some((d) => ddDistrictMatches(d, norm));
}

function ddCountryMatches(c: CountryEntry, norm: string): boolean {
  if (!norm) return true;
  if (
    normalizeBn(c.nameBn).includes(norm) ||
    normalizeBn(c.nameEn).includes(norm) ||
    normalizeBn(c.capitalBn).includes(norm) ||
    normalizeBn(c.capitalEn).includes(norm) ||
    normalizeBn(c.iso).includes(norm)
  ) {
    return true;
  }
  if (c.cities?.some((city) => normalizeBn(city).includes(norm))) return true;
  if (c.divisions?.some((div) => ddDivisionMatches(div, norm))) return true;
  return false;
}

function renderDropdownCountryList(
  continentId: string,
  query = '',
  activeCountryIso = '',
): string {
  const norm = normalizeBn(query);
  const list = getCountriesByContinent(continentId).filter((c) => ddCountryMatches(c, norm));

  if (list.length === 0) {
    return `<div class="py-6 px-3 text-center text-xs text-[var(--text-muted)]">এই মহাদেশে "${escapeHtml(query)}" নামে কোনো স্থান পাওয়া যায়নি।</div>`;
  }

  return list
    .map((country) => {
      const hasDivisions = Boolean(country.divisions && country.divisions.length > 0);
      const isBD = country.iso === 'BD';
      const isActive = country.iso === activeCountryIso;

      return `
        <button
          type="button"
          data-dd-country-iso="${escapeHtml(country.iso)}"
          class="liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm cursor-pointer ${
            isActive
              ? 'active'
              : isBD
                ? 'text-[var(--accent-text)] font-medium'
                : 'text-[var(--text-primary)]'
          }"
        >
          <span class="flex items-center gap-2 min-w-0">
            <span class="text-base leading-none shrink-0" aria-hidden="true">${isoToFlag(country.iso)}</span>
            <span class="truncate leading-snug py-0.5">${escapeHtml(country.nameBn)}</span>
          </span>
          <span class="inline-flex items-center gap-1.5 shrink-0">
            ${
              hasDivisions
                ? `<span class="text-[10px] tabular-nums text-[var(--text-muted)]">${toBnDigits(country.divisions!.length)}</span>`
                : ''
            }
            <span class="font-mono text-[10px] text-[var(--text-muted)]">${escapeHtml(country.iso)}</span>
            <span class="liquid-arrow text-[var(--text-muted)]">${icons.chevronRight('w-3 h-3')}</span>
          </span>
        </button>`;
    })
    .join('');
}

function renderCountryDetailPane(countryIso: string, query = ''): string {
  const country = CONTINENTS.flatMap((c) => getCountriesByContinent(c.id)).find(
    (c) => c.iso === countryIso,
  );
  if (!country) {
    return `<div class="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">যেকোনো দেশের ওপর মাউস রাখুন।</div>`;
  }

  const continent = CONTINENTS.find((c) => c.id === country.continentId);
  const norm = normalizeBn(query);
  const hasDivisions = Boolean(country.divisions && country.divisions.length > 0);
  const isBD = country.iso === 'BD';
  const postCount = getPostCountForCountry(country);
  const statusText =
    country.status === 'observer'
      ? 'জাতিসংঘ পর্যবেক্ষক রাষ্ট্র'
      : country.status === 'special_region'
        ? 'বিশেষ বা স্বশাসিত অঞ্চল'
        : 'জাতিসংঘ সদস্যরাষ্ট্র';

  return `
    <div class="space-y-4 text-xs pane-fade-in">
      <!-- Rich Header with Flag Badge & Glass Action Pill -->
      <div class="pb-3.5 pr-10 border-b border-black/6 dark:border-white/10 flex flex-wrap items-start justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0">
          <div class="w-11 h-11 rounded-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/15 shadow-sm flex items-center justify-center text-2xl leading-none shrink-0" aria-hidden="true">
            ${isoToFlag(country.iso)}
          </div>
          <div class="min-w-0">
            <div class="flex items-baseline gap-2 flex-wrap">
              <h4 class="font-editorial text-lg font-bold text-[var(--text-primary)] leading-snug">${escapeHtml(country.nameBn)}</h4>
              <span class="text-xs text-[var(--text-muted)]">${escapeHtml(country.nameEn)}</span>
            </div>
            <p class="text-[var(--text-muted)] mt-0.5 leading-relaxed">
              <span>${escapeHtml(statusText)}</span>
              <span aria-hidden="true"> · </span>
              <span class="font-mono text-[10px]">${escapeHtml(country.iso)}</span>
            </p>
          </div>
        </div>
        <a
          href="/world?country=${escapeHtml(country.iso)}"
          data-link
          data-close-all-dd
          class="liquid-action-pill liquid-item inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/15 text-xs font-medium text-[var(--accent-text)] shadow-sm whitespace-nowrap shrink-0"
        >
          <span>পূর্ণ পাতায় দেখুন</span>
          <span class="liquid-arrow">${icons.arrowRight('w-3.5 h-3.5')}</span>
        </a>
      </div>

      <!-- Quick Stats Glass Cards -->
      <div class="grid grid-cols-3 gap-2">
        <div class="rounded-xl liquid-glass-card px-3 py-2.5">
          <div class="text-[10px] text-[var(--text-muted)] mb-0.5">${country.status === 'special_region' ? 'প্রধান কেন্দ্র' : 'রাজধানী'}</div>
          <div class="text-xs font-semibold text-[var(--text-primary)] truncate leading-snug py-0.5">${escapeHtml(country.capitalBn)}</div>
        </div>
        <div class="rounded-xl liquid-glass-card px-3 py-2.5">
          <div class="text-[10px] text-[var(--text-muted)] mb-0.5">মহাদেশ</div>
          <div class="text-xs font-semibold text-[var(--text-primary)] truncate leading-snug py-0.5">${escapeHtml(continent?.nameBn || 'বিশ্ব')}</div>
        </div>
        <div class="rounded-xl liquid-glass-card px-3 py-2.5">
          <div class="text-[10px] text-[var(--text-muted)] mb-0.5">মোট প্রবন্ধ</div>
          <div class="text-xs font-semibold tabular-nums ${postCount > 0 ? 'text-[var(--accent-text)]' : 'text-[var(--text-primary)]'} leading-snug py-0.5">${toBnDigits(postCount)}টি</div>
        </div>
      </div>

      ${
        country.cities && country.cities.length > 0
          ? `
        <div>
          <div class="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">প্রধান শহরসমূহ</div>
          <div class="flex flex-wrap gap-1.5">
            ${country.cities
              .map(
                (city) =>
                  `<a href="/search?q=${encodeURIComponent(city)}" data-link data-close-all-dd class="liquid-item px-2.5 py-1 bg-white/50 dark:bg-white/5 border border-white/65 dark:border-white/10 text-[var(--text-secondary)] hover:text-[var(--accent-text)]">${escapeHtml(city)}</a>`,
              )
              .join('')}
          </div>
        </div>`
          : ''
      }

      ${
        hasDivisions
          ? `
        <div class="space-y-1.5 pt-1">
          <div class="text-[11px] font-medium text-[var(--text-muted)]">
            ${isBD ? 'বিভাগ → জেলা → উপজেলা ও উল্লেখযোগ্য এলাকা / গ্রাম' : 'বিভাগ বা রাজ্য → জেলা → শহর ও এলাকা'}
          </div>
          ${country
            .divisions!.map((div, dIdx) => {
              const divAutoOpen = Boolean(
                (norm && ddDivisionMatches(div, norm)) || (!norm && dIdx === 0),
              );
              const divUpzCount = div.districts.reduce((acc, d) => acc + d.upazilas.length, 0);
              return `
                <details ${divAutoOpen ? 'open' : ''} class="group/div rounded-xl liquid-glass-card overflow-hidden">
                  <summary class="px-3 py-2 cursor-pointer flex items-center justify-between gap-2 list-none hover:bg-white/45 dark:hover:bg-white/5 transition-colors">
                    <div class="min-w-0 flex items-baseline gap-2">
                      <span class="font-medium text-[var(--text-primary)] truncate">${escapeHtml(div.nameBn)}</span>
                    </div>
                    <div class="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                      <span>${toBnDigits(div.districts.length)} জেলা${divUpzCount > 0 ? ` · ${toBnDigits(divUpzCount)} উপজেলা` : ''}</span>
                      <span class="inline-flex items-center justify-center transition-transform duration-200 group-open/div:rotate-180">${icons.chevronDown('w-3 h-3')}</span>
                    </div>
                  </summary>
                  <div class="px-2.5 pb-2.5 pt-2 border-t border-black/6 dark:border-white/10 space-y-1.5 bg-white/30 dark:bg-white/[0.025]">
                    ${div.districts
                      .map((dist) => {
                        const distAutoOpen = Boolean(norm && ddDistrictMatches(dist, norm));
                        const locCount =
                          dist.localities?.reduce((a, g) => a + g.items.length, 0) || 0;
                        return `
                          <details ${distAutoOpen ? 'open' : ''} class="group/dist rounded-lg border border-white/60 dark:border-white/10 bg-white/35 dark:bg-white/[0.03] overflow-hidden">
                            <summary class="px-2.5 py-1.5 cursor-pointer flex items-center justify-between gap-2 list-none hover:bg-white/55 dark:hover:bg-white/5 transition-colors">
                              <span class="font-medium text-[var(--text-primary)] truncate">${escapeHtml(dist.nameBn)} জেলা</span>
                              <div class="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                                <span>${toBnDigits(dist.upazilas.length)} উপজেলা${locCount > 0 ? ` · ${toBnDigits(locCount)} এলাকা` : ''}</span>
                                <span class="inline-flex items-center justify-center transition-transform duration-200 group-open/dist:rotate-180">${icons.chevronDown('w-3 h-3')}</span>
                              </div>
                            </summary>
                            <div class="px-2.5 pb-2.5 pt-2 border-t border-[var(--border-hairline)]/60 space-y-2 text-[11px]">
                              ${
                                dist.cities?.length
                                  ? `<div class="text-[var(--text-secondary)] leading-relaxed"><span class="text-[var(--text-muted)] font-medium mr-1">সিটি/পৌরসভা:</span>${dist.cities.map((c) => escapeHtml(c)).join(' · ')}</div>`
                                  : ''
                              }
                              <div class="flex flex-wrap gap-1">
                                ${dist.upazilas
                                  .map(
                                    (u) =>
                                      `<a href="/search?q=${encodeURIComponent(u)}" data-link data-close-all-dd class="px-2 py-0.5 rounded-md border border-white/60 dark:border-white/10 bg-white/45 dark:bg-white/5 text-[var(--text-secondary)] hover:bg-white/80 dark:hover:bg-white/15 hover:text-[var(--accent-text)] transition-colors">${escapeHtml(u)}</a>`,
                                  )
                                  .join('')}
                              </div>
                              ${
                                dist.localities?.length
                                  ? `<div class="pt-1.5 border-t border-[var(--border-hairline)]/50 space-y-1">
                                      <div class="text-[var(--text-muted)] font-medium">পৌরসভা, ইউনিয়ন ও উল্লেখযোগ্য এলাকা / গ্রাম:</div>
                                      ${dist.localities
                                        .map(
                                          (g) =>
                                            `<div class="pl-2 border-l border-[var(--border-strong)]/60 leading-relaxed"><span class="text-[var(--text-primary)] font-medium">${escapeHtml(g.upazilaOrArea)}:</span> <span class="text-[var(--text-secondary)]">${g.items.map((i) => escapeHtml(i)).join(' · ')}</span></div>`,
                                        )
                                        .join('')}
                                    </div>`
                                  : ''
                              }
                            </div>
                          </details>`;
                      })
                      .join('')}
                  </div>
                </details>`;
            })
            .join('')}
        </div>`
          : `
        <div class="rounded-xl liquid-glass-card p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-[var(--text-primary)]">সংক্ষিপ্ত পরিচিতি</span>
            <span class="text-[10px] font-mono text-[var(--text-muted)]">${escapeHtml(country.capitalEn)}</span>
          </div>
          <p class="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            ${escapeHtml(country.nameBn)} ${escapeHtml(continent?.nameBn || 'বিশ্ব')} মহাদেশের একটি ${escapeHtml(statusText)}। এই দেশ সম্পর্কিত সকল বিশ্লেষণ, ভৌগোলিক তথ্য ও প্রকাশিত প্রবন্ধ নিচের লিংক থেকে খুঁজতে পারেন।
          </p>
          <div class="pt-1 flex flex-wrap gap-2">
            <a
              href="/search?q=${encodeURIComponent(country.nameBn)}"
              data-link
              data-close-all-dd
              class="liquid-action-pill liquid-item inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/55 dark:bg-white/10 border border-white/75 dark:border-white/15 text-[11px] font-medium text-[var(--accent-text)]"
            >
              <span>${escapeHtml(country.nameBn)} সম্পর্কিত লেখা খুঁজুন</span>
              <span class="liquid-arrow">${icons.arrowRight('w-3 h-3')}</span>
            </a>
          </div>
        </div>`
      }
    </div>
  `;
}

function renderWorldCountriesPane(
  continentId: string,
  query = '',
  activeCountryIso = '',
): string {
  const cont = CONTINENTS.find((c) => c.id === continentId);
  if (!cont) return '';
  const allCountries = getCountriesByContinent(continentId);
  const shortcutIsos = CONTINENT_SHORTCUTS[continentId] || [];
  const shortcuts = shortcutIsos
    .map((iso) => allCountries.find((c) => c.iso === iso))
    .filter((c): c is CountryEntry => Boolean(c));

  return `
    <div class="pb-2.5 mb-2 border-b border-black/6 dark:border-white/10 shrink-0 pane-fade-in">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-editorial text-lg font-bold text-[var(--text-primary)] truncate">
          ${escapeHtml(cont.nameBn)}
        </h3>
        <a
          href="/world?continent=${escapeHtml(cont.id)}"
          data-link
          data-close-all-dd
          class="liquid-action-pill inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0"
        >
          <span>সব দেখুন</span>
          <span class="liquid-arrow">→</span>
        </a>
      </div>
      <!-- Apple Spotlight-style Search Bar -->
      <div class="mt-2.5 relative">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none">${icons.search('w-3.5 h-3.5')}</span>
        <input
          type="search"
          id="nav-world-quick-search"
          value="${escapeHtml(query)}"
          placeholder="দেশ, জেলা, উপজেলা বা গ্রাম খুঁজুন..."
          class="spotlight-input w-full h-9 pl-9 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
        />
      </div>
      ${
        shortcuts.length > 0
          ? `
        <div class="mt-2 flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] text-[var(--text-muted)] mr-0.5">দ্রুত দেখুন:</span>
          ${shortcuts
            .map(
              (sc) => `
                <button
                  type="button"
                  data-dd-shortcut-iso="${escapeHtml(sc.iso)}"
                  class="liquid-item px-2.5 py-0.5 text-[11px] bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/10 text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer inline-flex items-center gap-1"
                >
                  <span aria-hidden="true">${isoToFlag(sc.iso)}</span>
                  <span>${escapeHtml(sc.nameBn)}</span>
                </button>`,
            )
            .join('')}
        </div>`
          : ''
      }
    </div>

    <div id="nav-world-country-list" class="space-y-0.5 overflow-y-auto subtle-scroll flex-1 min-h-0 pr-0.5">
      ${renderDropdownCountryList(continentId, query, activeCountryIso)}
    </div>
  `;
}

function renderDropdownTopicsPane(
  pillar: ReturnType<typeof getActivePillars>[number],
  topics: ReturnType<typeof getDb>['topics'],
): string {
  const pillarTopics = topics.filter((t) => t.pillarId === pillar.id && t.isActive);
  const pCount = getPostCountByPillar(pillar.id);

  return `
    <div class="pane-fade-in">
      <div class="flex items-start justify-between gap-4 pr-10 pb-4 mb-4 border-b border-black/6 dark:border-white/10">
        <div class="min-w-0">
          <div class="text-xs text-[var(--text-muted)] mb-1.5 flex items-center gap-2">
            <span class="w-6 h-6 rounded-md bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 inline-flex items-center justify-center text-[var(--accent-text)] shrink-0">
              ${getPillarIcon(pillar.slug, 'w-3.5 h-3.5')}
            </span>
            <span class="font-mono tabular-nums">স্তম্ভ ${toBnDigits(String(pillar.sortOrder).padStart(2, '0'))}</span>
            <span aria-hidden="true">·</span>
            <span class="truncate">${escapeHtml(pillar.nameEn)}</span>
          </div>
          <h3 class="font-editorial text-xl font-bold text-[var(--text-primary)] leading-snug">
            <a href="/pillar/${escapeHtml(pillar.slug)}" data-link data-close-all-dd class="hover:text-[var(--accent-text)] transition-colors">
              ${escapeHtml(pillar.nameBn)}
            </a>
          </h3>
          <p class="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed max-w-xl">
            ${escapeHtml(pillar.description)}
          </p>
        </div>
        <a
          href="/pillar/${escapeHtml(pillar.slug)}"
          data-link
          data-close-all-dd
          class="liquid-action-pill liquid-item inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/80 dark:border-white/15 bg-white/60 dark:bg-white/10 text-xs font-medium text-[var(--accent-text)] shadow-sm whitespace-nowrap shrink-0"
        >
          <span>${pCount > 0 ? `${toBnDigits(pCount)}টি লেখা` : 'পাতায় যান'}</span>
          <span class="liquid-arrow">${icons.arrowRight('w-3.5 h-3.5')}</span>
        </a>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
        ${pillarTopics
          .map((t) => {
            const cnt = getPostCountByTopic(t.id);
            return `
              <a
                href="/topic/${escapeHtml(t.slug)}"
                data-link
                data-close-all-dd
                class="liquid-item flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm ${
                  cnt > 0 ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-muted)]'
                }"
              >
                <span class="truncate leading-snug py-0.5">${escapeHtml(t.nameBn)}</span>
                <span class="inline-flex items-center gap-1 shrink-0">
                  <span class="text-xs tabular-nums ${cnt > 0 ? 'text-[var(--accent-text)] font-medium' : 'text-[var(--text-muted)]'}">
                    ${toBnDigits(cnt)}টি
                  </span>
                  <span class="liquid-arrow text-[var(--text-muted)]">${icons.chevronRight('w-3 h-3')}</span>
                </span>
              </a>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

export function renderFooter(): string {
  const { settings } = getDb();
  const dark = getTheme() === 'dark';

  return `
    <footer class="mt-20 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/55">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[var(--border-hairline)]">
          <!-- Column 1: পরিচিতি + ডিসক্লেইমার + সাপ্তাহিক জ্ঞানপত্র -->
          <div class="md:col-span-4">
            <a href="/" data-link aria-label="পরিসর — মূলপাতা">${renderBrandLogo("porishor-brand-footer")}</a>
            <p class="mt-3 text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
              ${escapeHtml(settings.footerNote)}
            </p>
            <p class="mt-3 text-xs text-[var(--text-muted)] max-w-sm leading-relaxed">
              ${escapeHtml(settings.editorialDisclaimer)}
            </p>

            <!-- Compact Weekly Digest Subscription -->
            <div class="mt-5 max-w-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]/80 p-3.5">
              <div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] mb-1">
                ${icons.mail('w-3.5 h-3.5 text-[var(--accent-text)]')}
                <span>সাপ্তাহিক জ্ঞানপত্র</span>
              </div>
              <p class="text-[11px] text-[var(--text-muted)] leading-relaxed mb-2.5">
                নতুন প্রবন্ধ প্রকাশিত হলেই ইমেইলে সংক্ষিপ্ত খবর পান।
              </p>
              <form id="footer-newsletter-form" class="flex items-center gap-2" novalidate>
                <label class="flex-1 min-w-0">
                  <span class="sr-only">আপনার ইমেইল ঠিকানা</span>
                  <input
                    type="email"
                    id="footer-newsletter-email"
                    required
                    placeholder="ইমেইল ঠিকানা..."
                    class="w-full h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
                  />
                </label>
                <button
                  type="submit"
                  class="h-9 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer shrink-0"
                >
                  যুক্ত হন
                </button>
              </form>
              <p id="footer-newsletter-status" class="hidden mt-2 text-[11px] font-medium leading-snug"></p>
            </div>
          </div>

          <!-- Column 2: বিভাগসমূহ -->
          <div class="md:col-span-3 md:pl-4">
            <h3 class="text-sm font-semibold text-[var(--text-primary)] mb-3">বিভাগসমূহ</h3>
            <ul class="space-y-2 text-sm text-[var(--text-secondary)]">
              <li><a href="/world" data-link class="hover:text-[var(--accent-text)]">বিশ্ব ভৌগোলিক সূচি</a></li>
              <li><a href="/pillars" data-link class="hover:text-[var(--accent-text)]">জ্ঞানস্তম্ভ ও বিষয়সমূহ</a></li>
              <li><a href="/collections" data-link class="hover:text-[var(--accent-text)]">পাঠ-তালিকা ও সিরিজ</a></li>
              <li><a href="/listen" data-link class="hover:text-[var(--accent-text)]">অডিও পাঠাগার</a></li>
              <li><a href="/writers" data-link class="hover:text-[var(--accent-text)]">লেখক ও অবদানকারী</a></li>
              <li><a href="/search" data-link class="hover:text-[var(--accent-text)]">প্রবন্ধ অনুসন্ধান</a></li>
              <li><a href="/saved" data-link class="hover:text-[var(--accent-text)]">সংরক্ষিত তালিকা</a></li>
              <li><a href="/archives" data-link class="hover:text-[var(--accent-text)]">প্রবন্ধ আর্কাইভ</a></li>
            </ul>
          </div>

          <!-- Column 3: তথ্য ও নীতিমালা -->
          <div class="md:col-span-3">
            <h3 class="text-sm font-semibold text-[var(--text-primary)] mb-3">তথ্য ও নীতিমালা</h3>
            <ul class="space-y-2 text-sm text-[var(--text-secondary)]">
              <li><a href="/about" data-link class="hover:text-[var(--accent-text)]">আমাদের সম্পর্কে</a></li>
              <li><a href="/editorial-policy" data-link class="hover:text-[var(--accent-text)]">সম্পাদনা ও তথ্য যাচাই নীতি</a></li>
              <li><a href="/contribute" data-link class="hover:text-[var(--accent-text)]">লেখা জমা দিন / অবদান রাখুন</a></li>
              <li><a href="/contact" data-link class="hover:text-[var(--accent-text)]">যোগাযোগ ও মতামত</a></li>
              <li><a href="/privacy" data-link class="hover:text-[var(--accent-text)]">গোপনীয়তা নীতি</a></li>
              <li><a href="/terms" data-link class="hover:text-[var(--accent-text)]">ব্যবহারের শর্তাবলি</a></li>
            </ul>
          </div>

          <!-- Column 4: পাঠক সুবিধা -->
          <div class="md:col-span-2">
            <h3 class="text-sm font-semibold text-[var(--text-primary)] mb-3">পাঠক সুবিধা</h3>
            <div class="flex flex-col items-start gap-2.5 text-sm">
              <button type="button" data-theme-toggle class="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">
                ${dark ? icons.sun('w-4 h-4') : icons.moon('w-4 h-4')}
                <span>${dark ? 'হালকা থিম' : 'ডার্ক থিম'}</span>
              </button>
              <button type="button" data-open-reader-settings class="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">
                <span class="w-4 text-center font-editorial font-bold text-[13px] leading-none">Aa</span>
                <span>পাঠক সেটিংস</span>
              </button>
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                <a href="/rss.xml" download="porishor-rss.xml" type="application/rss+xml" title="প্রবন্ধের RSS XML ডাউনলোড" class="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--accent-text)]">
                  ${icons.rss('w-4 h-4')}
                  <span>RSS ফিড</span>
                </a>
                <a href="/audio-rss.xml" download="porishor-audio-rss.xml" type="application/rss+xml" title="অডিও RSS XML ডাউনলোড" class="inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--accent-text)]">
                  ${icons.headphones('w-4 h-4')}
                  <span>Audio RSS</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        <div class="pt-6 sm:pr-16 lg:pr-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <p>© ${toBnDigits(new Date().getFullYear())} ${escapeHtml(settings.siteName)}। সর্বস্বত্ব সংরক্ষিত।</p>
            <div class="inline-flex items-center gap-1" role="group" aria-label="কমিউনিটি ও যোগাযোগ মাধ্যম">
              <button
                type="button"
                data-community-link="Telegram"
                aria-label="Telegram চ্যানেল"
                title="Telegram"
                class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-reading)] transition-colors cursor-pointer"
              >
                ${icons.telegram('w-3.5 h-3.5')}
              </button>
              <button
                type="button"
                data-community-link="Facebook"
                aria-label="Facebook পেজ"
                title="Facebook"
                class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-reading)] transition-colors cursor-pointer"
              >
                ${icons.facebook('w-3.5 h-3.5')}
              </button>
              <button
                type="button"
                data-community-link="X"
                aria-label="X প্রোফাইল"
                title="X"
                class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-reading)] transition-colors cursor-pointer"
              >
                ${icons.xSocial('w-3.5 h-3.5')}
              </button>
              <button
                type="button"
                data-community-link="GitHub"
                aria-label="GitHub রিপোজিটরি"
                title="GitHub"
                class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-reading)] transition-colors cursor-pointer"
              >
                ${icons.github('w-3.5 h-3.5')}
              </button>
            </div>
          </div>
          <p class="sm:whitespace-nowrap">বাংলাদেশ সময় (Asia/Dhaka) · বিজ্ঞাপনমুক্ত পাঠপরিবেশ</p>
        </div>
      </div>
    </footer>

    <button
      type="button"
      id="back-to-top"
      aria-label="উপরে ফিরে যান"
      class="no-print fixed bottom-6 right-6 z-30 w-10 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] shadow-md items-center justify-center hover:bg-[var(--bg-surface)] transition-all opacity-0 pointer-events-none hidden sm:inline-flex cursor-pointer"
    >
      ${icons.arrowUp('w-4 h-4')}
    </button>
  `;
}

let docDropdownCleanup: (() => void) | null = null;

function renderAuthButtonInner(): string {
  const reader = getSignedInReader();
  if (!reader) return icons.user('w-4 h-4');
  const initial = getReaderInitial(reader);
  return `<span class="w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-bold inline-flex items-center justify-center leading-none">${escapeHtml(initial)}</span>`;
}

function renderThemeChip(opt: (typeof LIGHT_THEME_OPTIONS)[number], activeTheme: ReaderTheme): string {
  const active = activeTheme === opt.id;
  return `
    <button
      type="button"
      data-reader-theme="${escapeHtml(opt.id)}"
      aria-pressed="${active ? 'true' : 'false'}"
      class="flex items-center gap-1.5 px-2 py-1.5 rounded-[11px] border text-[11px] transition-all cursor-pointer min-w-0 ${
        active
          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)] font-semibold bg-[var(--accent-soft)] text-[var(--text-primary)]'
          : 'border-[var(--border-hairline)] bg-black/[0.025] dark:bg-white/[0.04] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
      }"
    >
      <span
        class="w-[22px] h-[22px] rounded-[6px] inline-flex items-center justify-center text-[11px] font-bold font-editorial border shrink-0"
        style="background:${opt.swatchBg}; color:${opt.swatchText}; border-color:${opt.swatchBorder};"
      >
        অ
      </span>
      <span class="truncate leading-snug py-0.5">${escapeHtml(opt.label)}</span>
    </button>
  `;
}

function renderReaderPopoverContent(): string {
  const prefs = getReaderPrefs();
  const savedCount = getBookmarks().length;
  const isAuto = prefs.theme === 'auto';

  return `
    <div class="text-xs">
      <!-- Header -->
      <div class="flex items-center justify-between pb-3 mb-2 border-b border-[var(--border-hairline)]">
        <span class="text-[15px] font-bold text-[var(--text-primary)]">পড়ার সেটিংস</span>
        <button
          type="button"
          data-reader-close
          aria-label="পড়ার সেটিংস বন্ধ করুন"
          class="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          ${icons.x('w-4 h-4')}
        </button>
      </div>

      <!-- Theme: Light (6) -->
      <div class="text-[11px] font-semibold text-[var(--text-muted)] mt-3 mb-2">থিম · হালকা</div>
      <div class="grid grid-cols-3 gap-1.5">
        ${LIGHT_THEME_OPTIONS.map((opt) => renderThemeChip(opt, prefs.theme)).join('')}
      </div>

      <!-- Theme: Dark (7) -->
      <div class="text-[11px] font-semibold text-[var(--text-muted)] mt-3.5 mb-2">ডার্ক</div>
      <div class="grid grid-cols-3 gap-1.5">
        ${DARK_THEME_OPTIONS.map((opt) => renderThemeChip(opt, prefs.theme)).join('')}
      </div>

      <!-- Auto match device -->
      <button
        type="button"
        data-reader-theme="auto"
        aria-pressed="${isAuto ? 'true' : 'false'}"
        class="w-full mt-2 py-2 px-3 rounded-[11px] border text-xs transition-all cursor-pointer ${
          isAuto
            ? 'border-[var(--accent)] ring-1 ring-[var(--accent)] font-semibold bg-[var(--accent-soft)] text-[var(--text-primary)]'
            : 'border-[var(--border-hairline)] bg-black/[0.03] dark:bg-white/[0.05] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
        }"
      >
        অটো · ডিভাইস অনুযায়ী
      </button>

      <!-- Font (4 live preview Bangla font cards) -->
      <div class="text-[11px] font-semibold text-[var(--text-muted)] mt-4 mb-2">ফন্ট</div>
      <div class="grid grid-cols-2 gap-2">
        ${READER_FONT_OPTIONS.map((opt) => {
          const active = prefs.font === opt.id;
          return `
            <button
              type="button"
              data-reader-font="${escapeHtml(opt.id)}"
              aria-pressed="${active ? 'true' : 'false'}"
              class="text-left px-2.5 py-2.5 rounded-[12px] border transition-all cursor-pointer ${
                active
                  ? 'border-[var(--accent)] ring-1 ring-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-black/[0.025] dark:bg-white/[0.04] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }"
              style="font-family:${opt.stack};"
            >
              <span class="block text-[10.5px] text-[var(--text-muted)] font-ui mb-0.5 truncate">${escapeHtml(opt.label)}</span>
              <span class="block text-[13.5px] font-medium leading-snug py-0.5">${escapeHtml(opt.preview)}</span>
            </button>`;
        }).join('')}
      </div>

      <!-- Text Size (A - 100% - A) -->
      <div class="text-[11px] font-semibold text-[var(--text-muted)] mt-4 mb-2">লেখার আকার</div>
      <div class="flex items-center justify-between p-1 rounded-[12px] border border-[var(--border-hairline)] bg-black/[0.035] dark:bg-white/[0.05]">
        <button
          type="button"
          data-reader-size="-10"
          aria-label="অক্ষর ছোট করুন"
          class="flex-1 py-1.5 rounded-[8px] text-[13px] font-semibold text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          A
        </button>
        <span class="min-w-[56px] text-center text-[13px] font-semibold tabular-nums text-[var(--text-primary)]">${toBnDigits(prefs.sizePct)}%</span>
        <button
          type="button"
          data-reader-size="10"
          aria-label="অক্ষর বড় করুন"
          class="flex-1 py-1.5 rounded-[8px] text-[18px] font-semibold leading-none text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          A
        </button>
      </div>

      <!-- Line Spacing (Tight / Normal / Loose) -->
      <div class="text-[11px] font-semibold text-[var(--text-muted)] mt-4 mb-2">লাইন স্পেসিং</div>
      <div class="grid grid-cols-3 gap-1 p-1 rounded-[12px] border border-[var(--border-hairline)] bg-black/[0.035] dark:bg-white/[0.05]">
        ${READER_LINE_HEIGHT_OPTIONS.map((lh) => {
          const active = prefs.lineHeight === lh.id;
          return `
            <button
              type="button"
              data-reader-lh="${lh.id}"
              aria-pressed="${active ? 'true' : 'false'}"
              class="py-1.5 px-2 rounded-[9px] text-[12px] transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--bg-reading)] shadow-sm font-semibold text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
              }"
            >
              ${escapeHtml(lh.label)}
            </button>`;
        }).join('')}
      </div>

      <!-- Footer: Saved pieces count + Reset -->
      <div class="mt-4 pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12px]">
        <a href="/saved" data-link class="text-[var(--text-secondary)] hover:text-[var(--accent-text)] transition-colors">
          সংরক্ষিত লেখা: <strong class="font-semibold tabular-nums text-[var(--text-primary)]">${toBnDigits(savedCount)}টি</strong>
        </a>
        <button
          type="button"
          data-reader-reset
          class="px-2.5 py-1 rounded-[8px] border border-[var(--border-hairline)] text-[11.5px] font-medium text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          রিসেট
        </button>
      </div>
      <p class="mt-2 text-center text-[10.5px] text-[var(--text-muted)]">
        শুধু এই ডিভাইসে সংরক্ষিত থাকবে।
      </p>
    </div>
  `;
}

function renderAuthPopoverContent(errorMsg = ''): string {
  const reader = getSignedInReader();
  const bookmarkCount = getBookmarks().length;

  if (reader) {
    const initial = getReaderInitial(reader);
    return `
      <div class="space-y-4 text-xs">
        <div class="flex items-center gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div class="w-10 h-10 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-base font-bold inline-flex items-center justify-center shrink-0">
            ${escapeHtml(initial)}
          </div>
          <div class="min-w-0">
            <div class="text-sm font-semibold text-[var(--text-primary)] truncate">${escapeHtml(reader.name)}</div>
            <div class="text-[11px] text-[var(--text-muted)] truncate">${escapeHtml(reader.email)}</div>
          </div>
        </div>

        <div class="rounded-xl border border-[var(--border-hairline)] bg-white/45 dark:bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between">
          <span class="text-[var(--text-secondary)]">সংরক্ষিত প্রবন্ধ</span>
          <span class="text-sm font-semibold tabular-nums text-[var(--accent-text)]">${toBnDigits(bookmarkCount)}টি</span>
        </div>

        <div class="flex flex-col gap-2">
          <a
            href="/saved"
            data-link
            class="w-full h-9 rounded-xl bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
          >
            ${icons.bookmark('w-3.5 h-3.5')}
            <span>সংরক্ষিত তালিকা দেখুন</span>
          </a>
          <button
            type="button"
            data-auth-signout
            class="w-full h-9 rounded-xl border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--status-error)] hover:border-[var(--status-error)]/40 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            ${icons.logout('w-3.5 h-3.5')}
            <span>সাইন আউট</span>
          </button>
        </div>
      </div>
    `;
  }

  const pending = getPendingOtp();
  if (pending) {
    return `
      <form id="nav-auth-otp-form" class="space-y-3.5 text-xs">
        <div class="pb-2.5 border-b border-[var(--border-hairline)]">
          <div class="text-sm font-semibold text-[var(--text-primary)]">কোড যাচাই করুন</div>
          <p class="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">${escapeHtml(pending.email)}</p>
        </div>

        <p class="text-[11px] text-[var(--text-secondary)] leading-relaxed">আপনার ইমেইলে পাঠানো ৬ সংখ্যার কোডটি লিখুন। কোডের মেয়াদ ১০ মিনিট।</p>

        <div>
          <label for="nav-auth-otp-input" class="block text-[11px] font-medium text-[var(--text-muted)] mb-1">৬ সংখ্যার কোড</label>
          <input
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            id="nav-auth-otp-input"
            placeholder="000000"
            required
            class="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-white/75 dark:bg-white/[0.06] text-center font-mono text-base tracking-[0.25em] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        ${errorMsg ? `<p class="text-[11px] text-[var(--status-error)] font-medium">${escapeHtml(errorMsg)}</p>` : ''}

        <button
          type="submit"
          class="w-full h-9 rounded-xl bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
        >
          যাচাই ও প্রবেশ করুন
        </button>
        <div class="flex items-center justify-between text-[11px]">
          <button type="button" data-auth-change-email class="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline cursor-pointer">
            ← ইমেইল পরিবর্তন
          </button>
          <button type="button" data-auth-resend class="text-[var(--accent-text)] hover:underline cursor-pointer">
            নতুন কোড
          </button>
        </div>
      </form>
    `;
  }

  return `
    <button type="button" data-google-signin class="w-full h-10 mb-3 rounded-xl border border-[var(--border-strong)] bg-white text-[#202124] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-gray-50 cursor-pointer"><span class="font-bold text-base">G</span> Google দিয়ে চালিয়ে যান</button>
    <div class="text-center text-[10px] text-[var(--text-muted)] mb-3">অথবা ইমেইল দিয়ে প্রবেশ করুন</div>
    <form id="nav-auth-email-form" class="space-y-3.5 text-xs">
      <div class="pb-2.5 border-b border-[var(--border-hairline)]">
        <div class="text-sm font-semibold text-[var(--text-primary)]">পাসওয়ার্ড ছাড়াই প্রবেশ</div>
        <p class="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
          ইমেইল দিন — ৬ সংখ্যার এককালীন কোড দিয়ে নিরাপদে সাইন-ইন করুন।
        </p>
      </div>

      <div>
        <label for="nav-auth-email-input" class="block text-[11px] font-medium text-[var(--text-muted)] mb-1">আপনার ইমেইল</label>
        <input
          type="email"
          id="nav-auth-email-input"
          placeholder="reader@example.com"
          required
          class="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-white/75 dark:bg-white/[0.06] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
        />
      </div>

      ${errorMsg ? `<p class="text-[11px] text-[var(--status-error)] font-medium">${escapeHtml(errorMsg)}</p>` : ''}

      <button
        type="submit"
        class="w-full h-9 rounded-xl bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
      >
        কোড পাঠান
      </button>
      <p class="text-[10px] text-[var(--text-muted)] leading-relaxed">
        ইমেইল যাচাইয়ের পর নিরাপদে অ্যাকাউন্ট তৈরি হবে বা প্রবেশ সম্পন্ন হবে।
      </p>
    </form>
  `;
}

export function bindShellEvents(onThemeChanged: () => void, onNavigate?: (url: string) => void): void {
  if (docDropdownCleanup) {
    docDropdownCleanup();
    docDropdownCleanup = null;
  }

  // World & Pillars desktop dropdown references
  const wBtn = document.getElementById('nav-world-btn');
  const wChev = document.getElementById('nav-world-chevron');
  const wPanel = document.getElementById('nav-world-dropdown');
  const wCountriesPane = document.getElementById('nav-world-countries-pane');
  const wDetailPane = document.getElementById('nav-world-detail-pane');
  const wContinentBtns = document.querySelectorAll<HTMLButtonElement>('[data-dd-continent-id]');

  const pBtn = document.getElementById('nav-pillars-btn');
  const pChev = document.getElementById('nav-pillars-chevron');
  const pPanel = document.getElementById('nav-pillars-dropdown');
  const pTopicsPane = document.getElementById('nav-pillars-topics-pane');
  const pPillarBtns = document.querySelectorAll<HTMLButtonElement>('[data-dd-pillar-id]');

  const megaBackdrop = document.getElementById('nav-mega-backdrop');
  const navItems = document.querySelectorAll<HTMLElement>('[data-nav-item]');

  // Expandable Pill Search + Reader Settings (Aa) + Profile Auth popover references
  const expandSearchWrap = document.getElementById('nav-expand-search-wrap') as HTMLFormElement | null;
  const expandSearchInput = document.getElementById('nav-expand-search-input') as HTMLInputElement | null;
  const expandSearchClose = document.getElementById('nav-expand-search-close');
  const searchToggleBtn = document.getElementById('nav-search-toggle');

  const readerWrap = document.getElementById('nav-reader-wrap');
  const readerBtn = document.getElementById('nav-reader-btn');
  const readerPopover = document.getElementById('nav-reader-popover');

  const authWrap = document.getElementById('nav-auth-wrap');
  const authBtn = document.getElementById('nav-auth-btn');
  const authPopover = document.getElementById('nav-auth-popover');

  const ACTIVE_NAV_CLS = ['text-[var(--text-primary)]', 'border-[var(--accent)]'];
  const INACTIVE_NAV_CLS = [
    'text-[var(--text-secondary)]',
    'hover:text-[var(--text-primary)]',
    'border-transparent',
    'hover:border-[var(--border-strong)]',
  ];

  const syncNavActiveState = (openMenu: 'none' | 'world' | 'pillars') => {
    navItems.forEach((el) => {
      const shouldBeActive =
        openMenu === 'world'
          ? el === wBtn
          : openMenu === 'pillars'
            ? el === pBtn
            : el.dataset.routeActive === 'true';
      el.classList.remove(...ACTIVE_NAV_CLS, ...INACTIVE_NAV_CLS);
      el.classList.add(...(shouldBeActive ? ACTIVE_NAV_CLS : INACTIVE_NAV_CLS));
    });
  };

  let closeTimer: number | null = null;
  const cancelClose = () => {
    if (closeTimer !== null) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
  };

  const closePopovers = () => {
    readerPopover?.classList.add('hidden');
    readerBtn?.setAttribute('aria-expanded', 'false');
    authPopover?.classList.add('hidden');
    authBtn?.setAttribute('aria-expanded', 'false');
  };

  const closeExpandSearch = () => {
    if (!expandSearchWrap || expandSearchWrap.classList.contains('hidden')) return;
    expandSearchWrap.classList.add('hidden');
    searchToggleBtn?.classList.remove('hidden');
  };

  const openExpandSearch = () => {
    closeAllDd();
    closePopovers();
    searchToggleBtn?.classList.add('hidden');
    expandSearchWrap?.classList.remove('hidden');
    window.setTimeout(() => expandSearchInput?.focus(), 40);
  };

  const closeAllDd = () => {
    cancelClose();
    wPanel?.classList.add('hidden');
    wBtn?.setAttribute('aria-expanded', 'false');
    wChev?.classList.remove('rotate-180');
    pPanel?.classList.add('hidden');
    pBtn?.setAttribute('aria-expanded', 'false');
    pChev?.classList.remove('rotate-180');
    megaBackdrop?.classList.add('hidden');
    syncNavActiveState('none');
  };

  const closeEverything = () => {
    closeAllDd();
    closePopovers();
    closeExpandSearch();
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer = window.setTimeout(closeAllDd, 200);
  };

  const openWorldDd = () => {
    cancelClose();
    closePopovers();
    closeExpandSearch();
    pPanel?.classList.add('hidden');
    pBtn?.setAttribute('aria-expanded', 'false');
    pChev?.classList.remove('rotate-180');
    wPanel?.classList.remove('hidden');
    wBtn?.setAttribute('aria-expanded', 'true');
    wChev?.classList.add('rotate-180');
    megaBackdrop?.classList.remove('hidden');
    syncNavActiveState('world');
  };

  const openPillarsDd = () => {
    cancelClose();
    closePopovers();
    closeExpandSearch();
    wPanel?.classList.add('hidden');
    wBtn?.setAttribute('aria-expanded', 'false');
    wChev?.classList.remove('rotate-180');
    pPanel?.classList.remove('hidden');
    pBtn?.setAttribute('aria-expanded', 'true');
    pChev?.classList.add('rotate-180');
    megaBackdrop?.classList.remove('hidden');
    syncNavActiveState('pillars');
  };

  megaBackdrop?.addEventListener('click', closeEverything);

  const wireSpaLinksIn = (root: HTMLElement | null) => {
    root?.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
      a.addEventListener('click', (e) => {
        closeAllDd();
        if (onNavigate && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
          const href = a.getAttribute('href');
          if (href && href.startsWith('/')) {
            e.preventDefault();
            onNavigate(href);
          }
        }
      });
    });
  };

  // Hover & click for বিশ্ব ও দেশ dropdown
  wBtn?.addEventListener('mouseenter', openWorldDd);
  wBtn?.addEventListener('mouseleave', scheduleClose);
  wPanel?.addEventListener('mouseenter', cancelClose);
  wPanel?.addEventListener('mouseleave', scheduleClose);
  wBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (wPanel?.classList.contains('hidden')) openWorldDd();
    else closeAllDd();
  });

  let activeContinentId = CONTINENTS[0]?.id || 'asia';
  let activeCountryIso = getCountriesByContinent(activeContinentId)[0]?.iso || 'BD';
  let currentWorldQuery = '';

  const selectCountry = (iso: string, query = currentWorldQuery) => {
    if (!wDetailPane) return;
    activeCountryIso = iso;
    wCountriesPane?.querySelectorAll<HTMLButtonElement>('[data-dd-country-iso]').forEach((btn) => {
      const isActive = btn.dataset.ddCountryIso === iso;
      const isBD = btn.dataset.ddCountryIso === 'BD';
      btn.className = isActive
        ? 'liquid-item active w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm cursor-pointer'
        : isBD
          ? 'liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm cursor-pointer text-[var(--accent-text)] font-medium'
          : 'liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm cursor-pointer text-[var(--text-primary)]';
    });
    wDetailPane.innerHTML = renderCountryDetailPane(iso, query);
    wireSpaLinksIn(wDetailPane);
  };

  const wireCountryButtons = () => {
    wCountriesPane?.querySelectorAll<HTMLButtonElement>('[data-dd-country-iso]').forEach((btn) => {
      const iso = btn.dataset.ddCountryIso || '';
      btn.addEventListener('mouseenter', () => {
        if (iso !== activeCountryIso) selectCountry(iso);
      });
      btn.addEventListener('click', () => selectCountry(iso));
    });
  };

  const wireWorldPaneEvents = () => {
    if (!wCountriesPane) return;
    wireSpaLinksIn(wCountriesPane);
    wireCountryButtons();

    wCountriesPane.querySelectorAll<HTMLButtonElement>('[data-dd-shortcut-iso]').forEach((btn) => {
      const iso = btn.dataset.ddShortcutIso || '';
      btn.addEventListener('click', () => {
        selectCountry(iso);
        const matchBtn = wCountriesPane.querySelector<HTMLButtonElement>(
          `[data-dd-country-iso="${iso}"]`,
        );
        matchBtn?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });

    const quickSearch = wCountriesPane.querySelector<HTMLInputElement>('#nav-world-quick-search');
    const listEl = wCountriesPane.querySelector<HTMLElement>('#nav-world-country-list');

    quickSearch?.addEventListener('input', () => {
      currentWorldQuery = quickSearch.value;
      if (!listEl) return;
      const norm = normalizeBn(currentWorldQuery);
      const matches = getCountriesByContinent(activeContinentId).filter((c) =>
        ddCountryMatches(c, norm),
      );
      const nextIso =
        matches.find((c) => c.iso === activeCountryIso)?.iso || matches[0]?.iso || '';
      listEl.innerHTML = renderDropdownCountryList(
        activeContinentId,
        currentWorldQuery,
        nextIso,
      );
      wireCountryButtons();
      if (wDetailPane) {
        if (nextIso) {
          activeCountryIso = nextIso;
          wDetailPane.innerHTML = renderCountryDetailPane(nextIso, currentWorldQuery);
          wireSpaLinksIn(wDetailPane);
        } else {
          activeCountryIso = '';
          wDetailPane.innerHTML = `<div class="h-full flex items-center justify-center text-xs text-[var(--text-muted)] text-center px-4">“${escapeHtml(currentWorldQuery)}” নামে এই মহাদেশে কোনো স্থান পাওয়া যায়নি।</div>`;
        }
      }
    });
  };

  const selectContinent = (continentId: string, preferredIso = '') => {
    if (!wCountriesPane) return;
    activeContinentId = continentId;
    currentWorldQuery = '';
    const countries = getCountriesByContinent(continentId);
    const nextIso =
      preferredIso && countries.some((c) => c.iso === preferredIso)
        ? preferredIso
        : countries[0]?.iso || '';
    activeCountryIso = nextIso;

    wContinentBtns.forEach((btn) => {
      const active = btn.dataset.ddContinentId === continentId;
      btn.className = active
        ? 'liquid-item active w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer'
        : 'liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer text-[var(--text-primary)]';
    });

    wCountriesPane.innerHTML = renderWorldCountriesPane(continentId, '', nextIso);
    wireWorldPaneEvents();
    if (wDetailPane) {
      wDetailPane.innerHTML = renderCountryDetailPane(nextIso);
      wireSpaLinksIn(wDetailPane);
    }
  };

  // Wire initial columns
  wireWorldPaneEvents();
  if (wDetailPane) wireSpaLinksIn(wDetailPane);

  wContinentBtns.forEach((btn) => {
    const id = btn.dataset.ddContinentId || '';
    btn.addEventListener('mouseenter', () => {
      if (id !== activeContinentId) selectContinent(id);
    });
    btn.addEventListener('click', () => selectContinent(id));
  });

  const bdQuick = document.getElementById('nav-world-bd-quick');
  bdQuick?.addEventListener('mouseenter', () => selectContinent('asia', 'BD'));
  bdQuick?.addEventListener('click', () => selectContinent('asia', 'BD'));

  // Hover & click for স্তম্ভসমূহ dropdown
  pBtn?.addEventListener('mouseenter', openPillarsDd);
  pBtn?.addEventListener('mouseleave', scheduleClose);
  pPanel?.addEventListener('mouseenter', cancelClose);
  pPanel?.addEventListener('mouseleave', scheduleClose);
  pBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (pPanel?.classList.contains('hidden')) openPillarsDd();
    else closeAllDd();
  });

  const selectPillar = (pillarId: string) => {
    const { topics } = getDb();
    const pillar = getActivePillars().find((p) => p.id === pillarId);
    if (!pillar || !pTopicsPane) return;

    pPillarBtns.forEach((btn) => {
      const active = btn.dataset.ddPillarId === pillarId;
      btn.className = active
        ? 'liquid-item active w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer'
        : 'liquid-item w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer text-[var(--text-primary)]';
    });
    pTopicsPane.innerHTML = renderDropdownTopicsPane(pillar, topics);
    wireSpaLinksIn(pTopicsPane);
  };

  pPillarBtns.forEach((btn) => {
    const id = btn.dataset.ddPillarId || '';
    btn.addEventListener('click', () => selectPillar(id));
    btn.addEventListener('mouseenter', () => selectPillar(id));
  });

  document.querySelectorAll('[data-close-all-dd]').forEach((el) => {
    el.addEventListener('click', closeEverything);
  });

  // Expandable Pill Search events
  searchToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    openExpandSearch();
  });
  expandSearchClose?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeExpandSearch();
  });
  expandSearchWrap?.addEventListener('click', (e) => e.stopPropagation());
  expandSearchWrap?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = expandSearchInput?.value.trim() || '';
    const targetUrl = q ? `/search?q=${encodeURIComponent(q)}` : '/search';
    closeExpandSearch();
    if (onNavigate) onNavigate(targetUrl);
    else window.location.assign(targetUrl);
  });

  // Reader Settings (Aa) Popover events
  const bindReaderPopoverEvents = () => {
    if (!readerPopover) return;
    readerPopover.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
      a.addEventListener('click', (e) => {
        closePopovers();
        if (onNavigate && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
          const href = a.getAttribute('href');
          if (href && href.startsWith('/')) {
            e.preventDefault();
            onNavigate(href);
          }
        }
      });
    });
    readerPopover.querySelector<HTMLButtonElement>('[data-reader-close]')?.addEventListener('click', () => {
      readerPopover.classList.add('hidden');
      readerBtn?.setAttribute('aria-expanded', 'false');
    });
    readerPopover.querySelectorAll<HTMLButtonElement>('[data-reader-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const theme = btn.dataset.readerTheme as ReaderTheme;
        saveReaderPrefs({ theme });
        readerPopover.innerHTML = renderReaderPopoverContent();
        bindReaderPopoverEvents();
      });
    });
    readerPopover.querySelectorAll<HTMLButtonElement>('[data-reader-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const font = btn.dataset.readerFont as ReaderFont;
        saveReaderPrefs({ font });
        readerPopover.innerHTML = renderReaderPopoverContent();
        bindReaderPopoverEvents();
      });
    });
    readerPopover.querySelectorAll<HTMLButtonElement>('[data-reader-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.readerSize || '0');
        const current = getReaderPrefs();
        const next = saveReaderPrefs({ sizePct: current.sizePct + delta });
        const articleSizeEl = document.getElementById('font-size-val');
        if (articleSizeEl) articleSizeEl.textContent = `${toBnDigits(next.sizePct)}%`;
        readerPopover.innerHTML = renderReaderPopoverContent();
        bindReaderPopoverEvents();
      });
    });
    readerPopover.querySelectorAll<HTMLButtonElement>('[data-reader-lh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lineHeight = btn.dataset.readerLh as ReaderLineHeight;
        saveReaderPrefs({ lineHeight });
        readerPopover.innerHTML = renderReaderPopoverContent();
        bindReaderPopoverEvents();
      });
    });
    readerPopover.querySelector<HTMLButtonElement>('[data-reader-reset]')?.addEventListener('click', () => {
      const next = resetReaderPrefs();
      const articleSizeEl = document.getElementById('font-size-val');
      if (articleSizeEl) articleSizeEl.textContent = `${toBnDigits(next.sizePct)}%`;
      readerPopover.innerHTML = renderReaderPopoverContent();
      bindReaderPopoverEvents();
      showToast('পড়ার সেটিংস ডিফল্টে ফিরিয়ে আনা হয়েছে।', 'info');
    });
  };
  bindReaderPopoverEvents();
  readerPopover?.addEventListener('click', (e) => e.stopPropagation());
  readerBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = readerPopover?.classList.contains('hidden');
    closeAllDd();
    closeExpandSearch();
    authPopover?.classList.add('hidden');
    authBtn?.setAttribute('aria-expanded', 'false');
    if (isHidden) {
      readerPopover!.innerHTML = renderReaderPopoverContent();
      bindReaderPopoverEvents();
      readerPopover?.classList.remove('hidden');
      readerBtn.setAttribute('aria-expanded', 'true');
    } else {
      readerPopover?.classList.add('hidden');
      readerBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // Passwordless Sign-in Popover events
  const refreshAuthUi = (errorMsg = '') => {
    if (authBtn) authBtn.innerHTML = renderAuthButtonInner();
    if (authPopover) {
      authPopover.innerHTML = renderAuthPopoverContent(errorMsg);
      bindAuthPopoverEvents();
    }
  };

  const bindAuthPopoverEvents = () => {
    if (!authPopover) return;
    authPopover.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
      a.addEventListener('click', (e) => {
        closePopovers();
        if (onNavigate && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
          const href = a.getAttribute('href');
          if (href && href.startsWith('/')) {
            e.preventDefault();
            onNavigate(href);
          }
        }
      });
    });

    authPopover.querySelector<HTMLButtonElement>('[data-google-signin]')?.addEventListener('click', () => { try { startGoogleReaderSignIn(); } catch (error) { showToast(error instanceof Error ? error.message : 'Google লগইন চালু করা যায়নি।', 'error'); } });

    const emailForm = authPopover.querySelector<HTMLFormElement>('#nav-auth-email-form');
    emailForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = emailForm.querySelector<HTMLInputElement>('#nav-auth-email-input');
      const email = input?.value.trim().toLowerCase() || '';
      const submit = emailForm.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        refreshAuthUi('সঠিক ইমেইল ঠিকানা লিখুন।');
        return;
      }
      if (submit) { submit.disabled = true; submit.textContent = 'কোড পাঠানো হচ্ছে…'; }
      try {
        await sendReaderEmailOtp(email);
        createPendingOtp(email);
        refreshAuthUi();
        showToast('আপনার ইমেইলে ৬ সংখ্যার কোড পাঠানো হয়েছে।', 'success');
        window.setTimeout(() => authPopover?.querySelector<HTMLInputElement>('#nav-auth-otp-input')?.focus(), 40);
      } catch (error) {
        refreshAuthUi(error instanceof Error ? error.message : 'ইমেইলে কোড পাঠানো যায়নি।');
      }
    });

    const otpForm = authPopover.querySelector<HTMLFormElement>('#nav-auth-otp-form');
    otpForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const pending = getPendingOtp();
      const input = otpForm.querySelector<HTMLInputElement>('#nav-auth-otp-input');
      const submit = otpForm.querySelector<HTMLButtonElement>('button[type="submit"]');
      const code = input?.value.trim() || '';
      if (!pending) { refreshAuthUi('কোডের মেয়াদ শেষ। আবার ইমেইল দিন।'); return; }
      if (!/^\d{6}$/.test(code)) { refreshAuthUi('৬ সংখ্যার সঠিক কোডটি লিখুন।'); return; }
      if (submit) { submit.disabled = true; submit.textContent = 'যাচাই হচ্ছে…'; }
      try {
        const session = await verifyReaderEmailOtp(pending.email, code);
        const authUser = session.user as typeof session.user & { user_metadata?: { full_name?: string; name?: string } };
        const reader = saveSignedInReader(pending.email, authUser.user_metadata?.full_name || authUser.user_metadata?.name);
        refreshAuthUi();
        showToast(`স্বাগতম, ${reader.name}!`, 'success');
      } catch (error) {
        refreshAuthUi(error instanceof Error ? error.message : 'কোড যাচাই করা যায়নি।');
      }
    });

    authPopover.querySelector<HTMLButtonElement>('[data-auth-change-email]')?.addEventListener('click', () => {
      clearPendingOtp();
      refreshAuthUi();
    });

    authPopover.querySelector<HTMLButtonElement>('[data-auth-resend]')?.addEventListener('click', async () => {
      const pending = getPendingOtp();
      if (!pending) { refreshAuthUi('কোডের মেয়াদ শেষ। আবার ইমেইল দিন।'); return; }
      try {
        await sendReaderEmailOtp(pending.email);
        createPendingOtp(pending.email);
        refreshAuthUi();
        showToast('নতুন কোড ইমেইলে পাঠানো হয়েছে।', 'success');
      } catch (error) {
        refreshAuthUi(error instanceof Error ? error.message : 'নতুন কোড পাঠানো যায়নি।');
      }
    });

    authPopover.querySelector<HTMLButtonElement>('[data-auth-signout]')?.addEventListener('click', () => {
      signOutReader();
      void signOutSupabase();
      void signOutGoogleReader();
      refreshAuthUi();
      showToast('সফলভাবে সাইন আউট হয়েছে।', 'info');
    });
  };
  bindAuthPopoverEvents();
  authPopover?.addEventListener('click', (e) => e.stopPropagation());
  authBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = authPopover?.classList.contains('hidden');
    closeAllDd();
    closeExpandSearch();
    readerPopover?.classList.add('hidden');
    readerBtn?.setAttribute('aria-expanded', 'false');
    if (isHidden) {
      refreshAuthUi();
      authPopover?.classList.remove('hidden');
      authBtn.setAttribute('aria-expanded', 'true');
    } else {
      authPopover?.classList.add('hidden');
      authBtn.setAttribute('aria-expanded', 'false');
    }
  });

  const onDocClick = (e: MouseEvent) => {
    const target = e.target as Node;
    const inWorld = wPanel?.contains(target) || wBtn?.contains(target);
    const inPillars = pPanel?.contains(target) || pBtn?.contains(target);
    const inReader = readerWrap?.contains(target);
    const inAuth = authWrap?.contains(target);
    const inSearch = expandSearchWrap?.contains(target) || searchToggleBtn?.contains(target);
    if (!inWorld && !inPillars) closeAllDd();
    if (!inReader) {
      readerPopover?.classList.add('hidden');
      readerBtn?.setAttribute('aria-expanded', 'false');
    }
    if (!inAuth) {
      authPopover?.classList.add('hidden');
      authBtn?.setAttribute('aria-expanded', 'false');
    }
    if (!inSearch) closeExpandSearch();
  };
  const onDocKey = (e: KeyboardEvent) => {
    const mobileDrawer = document.getElementById('mobile-drawer');
    const drawerOpen = Boolean(mobileDrawer && !mobileDrawer.classList.contains('hidden'));

    if (e.key === 'Escape') {
      closeEverything();
      if (drawerOpen && mobileDrawer) {
        mobileDrawer.classList.add('hidden');
        mobileDrawer.setAttribute('aria-hidden', 'true');
        document.getElementById('mobile-menu-open')?.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('overflow-hidden');
        document.getElementById('mobile-menu-open')?.focus();
      }
      return;
    }

    // Keep keyboard focus inside the modal navigation drawer while it is open.
    if (e.key === 'Tab' && drawerOpen && mobileDrawer) {
      const focusable = Array.from(
        mobileDrawer.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) {
        e.preventDefault();
        mobileDrawer.querySelector<HTMLElement>('aside[role="dialog"]')?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKey);
  docDropdownCleanup = () => {
    cancelClose();
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onDocKey);
  };

  // Mobile drawer
  const drawer = document.getElementById('mobile-drawer');
  const openBtn = document.getElementById('mobile-menu-open');
  const closeBtn = document.getElementById('mobile-menu-close');
  const backdrop = document.getElementById('mobile-drawer-backdrop');

  const closeDrawer = (restoreFocus = true) => {
    if (!drawer) return;
    drawer.classList.add('hidden');
    drawer.setAttribute('aria-hidden', 'true');
    openBtn?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('overflow-hidden');
    if (restoreFocus) openBtn?.focus();
  };

  openBtn?.addEventListener('click', () => {
    if (!drawer) return;
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('overflow-hidden');
    closeBtn?.focus();
  });
  closeBtn?.addEventListener('click', () => closeDrawer());
  backdrop?.addEventListener('click', () => closeDrawer());
  drawer?.querySelectorAll('a[data-link]').forEach((a) => a.addEventListener('click', () => closeDrawer()));

  const mwToggle = document.getElementById('mobile-world-toggle');
  const mwList = document.getElementById('mobile-world-list');
  const mwChev = document.getElementById('mobile-world-chevron');
  mwToggle?.addEventListener('click', () => {
    const open = mwList?.classList.contains('hidden');
    mwList?.classList.toggle('hidden', !open);
    mwToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    mwChev?.classList.toggle('rotate-180', Boolean(open));
  });

  const mpToggle = document.getElementById('mobile-pillars-toggle');
  const mpList = document.getElementById('mobile-pillars-list');
  const mpChev = document.getElementById('mobile-pillars-chevron');
  mpToggle?.addEventListener('click', () => {
    const open = mpList?.classList.contains('hidden');
    mpList?.classList.toggle('hidden', !open);
    mpToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    mpChev?.classList.toggle('rotate-180', Boolean(open));
  });

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', onThemeChanged);
  });

  // Footer Reader Settings (Aa) trigger opens the sticky header's Liquid Glass popover
  document.querySelectorAll('[data-open-reader-settings]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllDd();
      closeExpandSearch();
      authPopover?.classList.add('hidden');
      authBtn?.setAttribute('aria-expanded', 'false');
      if (readerPopover && readerBtn) {
        readerPopover.innerHTML = renderReaderPopoverContent();
        bindReaderPopoverEvents();
        readerPopover.classList.remove('hidden');
        readerBtn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // Footer Community icon buttons (honest notice until official channel URLs are configured)
  document.querySelectorAll<HTMLButtonElement>('[data-community-link]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.communityLink || 'কমিউনিটি';
      showToast(`${name} চ্যানেলের আনুষ্ঠানিক লিংক শীঘ্রই যুক্ত করা হবে।`, 'info');
    });
  });

  // Footer Weekly Digest subscription form (shared localStorage key with homepage newsletter)
  const footerNewsletterForm = document.getElementById('footer-newsletter-form') as HTMLFormElement | null;
  const footerNewsletterEmail = document.getElementById('footer-newsletter-email') as HTMLInputElement | null;
  const footerNewsletterStatus = document.getElementById('footer-newsletter-status');
  footerNewsletterForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = (footerNewsletterEmail?.value || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      if (footerNewsletterStatus) {
        footerNewsletterStatus.className = 'mt-2 text-[11px] font-medium leading-snug text-[var(--status-error)]';
        footerNewsletterStatus.textContent = 'সঠিক ইমেইল ঠিকানা লিখুন।';
      }
      footerNewsletterEmail?.focus();
      return;
    }

    const button = footerNewsletterForm?.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'যোগ হচ্ছে…'; }
    try {
      const result = await subscribeToNewsletter(raw, 'footer');
      if (footerNewsletterStatus) {
        footerNewsletterStatus.className = 'mt-2 text-[11px] font-medium leading-snug text-[var(--status-success)]';
        footerNewsletterStatus.textContent = result.alreadySubscribed
          ? 'এই ইমেইলটি আগে থেকেই তালিকায় আছে।'
          : 'ধন্যবাদ! সাপ্তাহিক জ্ঞানপত্রে যুক্ত হয়েছেন।';
      }
      if (footerNewsletterEmail) footerNewsletterEmail.value = '';
      showToast(result.alreadySubscribed ? 'আপনি আগে থেকেই সাবস্ক্রাইব করেছেন।' : 'সাপ্তাহিক জ্ঞানপত্রে যুক্ত হওয়ার জন্য ধন্যবাদ।', 'success');
    } catch (error) {
      if (footerNewsletterStatus) {
        footerNewsletterStatus.className = 'mt-2 text-[11px] font-medium leading-snug text-[var(--status-error)]';
        footerNewsletterStatus.textContent = error instanceof Error ? error.message : 'সাবস্ক্রিপশন যোগ করা যায়নি। আবার চেষ্টা করুন।';
      }
    } finally {
      if (button) { button.disabled = false; button.textContent = 'যুক্ত হন'; }
    }
  });

  const backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    const updateVis = () => {
      const show = window.scrollY > 420;
      backToTop.classList.toggle('opacity-0', !show);
      backToTop.classList.toggle('pointer-events-none', !show);
    };
    window.addEventListener('scroll', updateVis, { passive: true });
    updateVis();
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}
