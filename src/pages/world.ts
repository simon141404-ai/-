import type { AdminDistrict, AdminDivision, CountryEntry } from '../data/worldTypes';
import { CONTINENTS, COUNTRIES, getCountriesByContinent, getWorldStats } from '../data/worldGeo';
import { getDb } from '../services/dataStore';
import { icons } from '../components/icons';
import { renderEmptyState } from '../components/ui';
import { escapeHtml, normalizeBn, toBnDigits, updateDocumentMeta } from '../utils/format';

type StatusFilter = 'all' | 'un_member' | 'non_un';

function getStatusInlineLabel(country: CountryEntry): string {
  if (country.status === 'observer') return 'জাতিসংঘ পর্যবেক্ষক রাষ্ট্র';
  if (country.status === 'special_region') return 'বিশেষ বা স্বশাসিত অঞ্চল';
  return '';
}

export function renderWorldPage(params?: URLSearchParams): string {
  const { settings } = getDb();
  const stats = getWorldStats();
  const initialCountry = (params?.get('country') || '').toUpperCase();
  const initialContinent =
    params?.get('continent') ||
    (initialCountry ? COUNTRIES.find((c) => c.iso === initialCountry)?.continentId || '' : '');

  updateDocumentMeta({
    title: `বিশ্ব ভৌগোলিক ও প্রশাসনিক সূচি — ${settings.siteName}`,
    description: `পৃথিবীর ${toBnDigits(stats.continents)}টি মহাদেশ, ${toBnDigits(stats.unMembers)}টি জাতিসংঘ সদস্যরাষ্ট্র, পর্যবেক্ষক ও বিশেষ অঞ্চলসহ মোট ${toBnDigits(stats.totalEntries)}টি দেশ ও অঞ্চল এবং বাংলাদেশের ${toBnDigits(stats.bdDivisions)}টি বিভাগ, ${toBnDigits(stats.bdDistricts)}টি জেলা ও ${toBnDigits(stats.bdUpazilas)}টি উপজেলার সুবিন্যস্ত সূচি।`,
    robots: 'index, follow',
  });

  const openContinents = new Set<string>(initialContinent ? [initialContinent] : ['asia']);
  const openCountries = new Set<string>(initialCountry ? [initialCountry] : []);
  const nonUnCount = stats.observers + stats.specialRegions;

  return `
    <div class="page-enter max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="mb-9 pb-8 border-b border-[var(--border-hairline)]">
        <p class="text-xs font-medium text-[var(--accent-text)] mb-2">ভৌগোলিক ও প্রশাসনিক তথ্যভাণ্ডার</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight mb-3">
          বিশ্ব ভৌগোলিক ও প্রশাসনিক সূচি
        </h1>
        <p class="text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
          পৃথিবীর ${toBnDigits(stats.continents)}টি মহাদেশজুড়ে ${toBnDigits(stats.unMembers)}টি জাতিসংঘ সদস্যরাষ্ট্র, ${toBnDigits(stats.observers)}টি পর্যবেক্ষক রাষ্ট্র ও ${toBnDigits(stats.specialRegions)}টি বিশেষ বা স্বশাসিত অঞ্চলসহ মোট ${toBnDigits(stats.totalEntries)}টি দেশ ও অঞ্চল এখানে সংকলিত। প্রতিটি মহাদেশ খুলে দেশ, বিভাগ বা রাজ্য, জেলা, উপজেলা এবং উল্লেখযোগ্য পৌরসভা, ইউনিয়ন ও এলাকা/গ্রাম দেখা যাবে।
        </p>

        <!-- Quiet Editorial Summary Strip -->
        <dl class="mt-7 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-4 py-4 border-y border-[var(--border-hairline)]">
          <div>
            <dt class="text-xs text-[var(--text-muted)]">মহাদেশ</dt>
            <dd class="font-editorial text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">${toBnDigits(stats.continents)}</dd>
          </div>
          <div>
            <dt class="text-xs text-[var(--text-muted)]">মোট দেশ ও অঞ্চল</dt>
            <dd class="font-editorial text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">${toBnDigits(stats.totalEntries)}</dd>
          </div>
          <div>
            <dt class="text-xs text-[var(--text-muted)]">জাতিসংঘ সদস্য</dt>
            <dd class="font-editorial text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">${toBnDigits(stats.unMembers)}</dd>
          </div>
          <div>
            <dt class="text-xs text-[var(--text-muted)]">পর্যবেক্ষক ও বিশেষ</dt>
            <dd class="font-editorial text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">${toBnDigits(nonUnCount)}</dd>
          </div>
          <div>
            <dt class="text-xs text-[var(--text-muted)]">বাংলাদেশ বিভাগ ও জেলা</dt>
            <dd class="font-editorial text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">${toBnDigits(stats.bdDivisions)} / ${toBnDigits(stats.bdDistricts)}</dd>
          </div>
          <div>
            <dt class="text-xs text-[var(--text-muted)]">বাংলাদেশ উপজেলা</dt>
            <dd class="font-editorial text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-0.5">${toBnDigits(stats.bdUpazilas)}</dd>
          </div>
        </dl>

        <!-- Search & Action Controls -->
        <div class="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <div class="relative flex-1">
            <input
              type="search"
              id="world-search-input"
              placeholder="মহাদেশ, দেশ, বিভাগ, জেলা, উপজেলা, ইউনিয়ন বা গ্রাম খুঁজুন..."
              class="w-full h-11 pl-4 pr-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <span class="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none">${icons.search('w-4 h-4')}</span>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              id="world-jump-bd"
              class="h-11 px-4 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              বাংলাদেশ সূচি
            </button>
            <button
              type="button"
              id="world-expand-all"
              class="h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap"
            >
              সব খুলুন
            </button>
            <button
              type="button"
              id="world-collapse-all"
              class="h-11 px-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
            >
              সব বন্ধ করুন
            </button>
          </div>
        </div>

        <!-- Status Filter Tabs (Clean editorial underline style) -->
        <div class="mt-5 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)]">
          <div role="tablist" aria-label="রাষ্ট্রের শ্রেণিবিন্যাস" class="flex flex-wrap items-center gap-6 text-sm -mb-px">
            <button
              type="button"
              role="tab"
              aria-selected="true"
              data-world-status-tab="all"
              class="pb-3 border-b-2 border-[var(--accent)] text-[var(--text-primary)] font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              সকল দেশ ও অঞ্চল (${toBnDigits(stats.totalEntries)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="false"
              data-world-status-tab="un_member"
              class="pb-3 border-b-2 border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap transition-colors"
            >
              জাতিসংঘ সদস্য (${toBnDigits(stats.unMembers)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="false"
              data-world-status-tab="non_un"
              class="pb-3 border-b-2 border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap transition-colors"
            >
              পর্যবেক্ষক ও বিশেষ অঞ্চল (${toBnDigits(nonUnCount)})
            </button>
          </div>
          <div class="pb-3 flex items-center gap-4 text-xs text-[var(--text-muted)]">
            <span id="world-status-text" class="tabular-nums">মোট ${toBnDigits(stats.continents)}টি মহাদেশ · ${toBnDigits(stats.totalEntries)}টি দেশ ও অঞ্চল</span>
            <a href="/pillars" data-link class="text-[var(--accent-text)] font-medium hover:underline whitespace-nowrap">স্তম্ভসমূহ দেখুন →</a>
          </div>
        </div>
      </header>

      <div id="world-continents-container" class="space-y-4">
        ${renderContinentsHtml('', 'all', openContinents, openCountries)}
      </div>

      <footer class="mt-10 pt-6 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)] leading-relaxed space-y-1.5">
        <p>
          <span class="font-medium text-[var(--text-secondary)]">তথ্যসূত্র ও বিন্যাস:</span>
          জাতিসংঘের স্বীকৃত ১৯৩টি সদস্যরাষ্ট্র, ২টি স্থায়ী পর্যবেক্ষক রাষ্ট্র (ফিলিস্তিন ও ভ্যাটিকান সিটি) এবং আন্তর্জাতিকভাবে বহুল ব্যবহৃত ৯টি স্বশাসিত বা বিশেষ অঞ্চল (তাইওয়ান, কসোভো, হংকং, ম্যাকাও, পশ্চিম সাহারা, গ্রিনল্যান্ড, পুয়ের্তো রিকো, ফ্রেঞ্চ গায়ানা ও অ্যান্টার্কটিকা গবেষণা অঞ্চল) মহাদেশভিত্তিক সাজানো হয়েছে।
        </p>
        <p>
          <span class="font-medium text-[var(--text-secondary)]">বাংলাদেশের স্থানীয় স্তর:</span>
          সকল ${toBnDigits(stats.bdDivisions)}টি বিভাগ, ${toBnDigits(stats.bdDistricts)}টি জেলা ও ${toBnDigits(stats.bdUpazilas)}টি উপজেলা পূর্ণাঙ্গভাবে তালিকাভুক্ত। সারাদেশে ৪,৫০০-এর বেশি ইউনিয়ন ও ৮৭,০০০-এর বেশি গ্রাম থাকায় বর্তমানে নির্বাচিত ${toBnDigits(stats.bdLocalityCount)}টি যাচাইকৃত পৌরসভা, ইউনিয়ন, ঐতিহাসিক স্থান ও উল্লেখযোগ্য গ্রাম/এলাকা সংযুক্ত করা হয়েছে।
        </p>
      </footer>
    </div>
  `;
}

function districtMatches(d: AdminDistrict, norm: string): boolean {
  if (!norm) return true;
  if (normalizeBn(d.nameBn).includes(norm) || normalizeBn(d.nameEn).includes(norm)) return true;
  if (d.cities?.some((c) => normalizeBn(c).includes(norm))) return true;
  if (d.upazilas.some((u) => normalizeBn(u).includes(norm))) return true;
  if (
    d.localities?.some(
      (g) =>
        normalizeBn(g.upazilaOrArea).includes(norm) ||
        g.items.some((item) => normalizeBn(item).includes(norm)),
    )
  ) {
    return true;
  }
  return false;
}

function divisionMatches(div: AdminDivision, norm: string): boolean {
  if (!norm) return true;
  if (normalizeBn(div.nameBn).includes(norm) || normalizeBn(div.nameEn).includes(norm)) return true;
  if (div.hqCity && normalizeBn(div.hqCity).includes(norm)) return true;
  return div.districts.some((d) => districtMatches(d, norm));
}

function countryMatches(c: CountryEntry, norm: string): boolean {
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
  if (c.divisions?.some((div) => divisionMatches(div, norm))) return true;
  return false;
}

function matchesStatusFilter(c: CountryEntry, statusFilter: StatusFilter): boolean {
  if (statusFilter === 'all') return true;
  if (statusFilter === 'un_member') return c.status === 'un_member';
  return c.status === 'observer' || c.status === 'special_region';
}

function renderDistrictHtml(dist: AdminDistrict, countryName: string, norm: string): string {
  const autoOpen = Boolean(norm && districtMatches(dist, norm));
  const cities = dist.cities || [];
  const localities = dist.localities || [];
  const distNameMatched =
    !norm || normalizeBn(dist.nameBn).includes(norm) || normalizeBn(dist.nameEn).includes(norm);

  const filteredUpazilas = distNameMatched
    ? dist.upazilas
    : dist.upazilas.filter((u) => normalizeBn(u).includes(norm));
  const shownUpazilas = filteredUpazilas.length > 0 ? filteredUpazilas : dist.upazilas;

  const shownLocalities = distNameMatched
    ? localities
    : localities.filter(
        (g) =>
          normalizeBn(g.upazilaOrArea).includes(norm) ||
          g.items.some((item) => normalizeBn(item).includes(norm)),
      );
  const localityItemTotal = localities.reduce((acc, g) => acc + g.items.length, 0);

  return `
    <details ${autoOpen ? 'open' : ''} class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
      <summary class="px-4 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-sm hover:bg-[var(--bg-surface)]/50 list-none">
        <div class="flex flex-wrap items-baseline gap-x-2 min-w-0">
          <span class="font-medium text-[var(--text-primary)] truncate">${escapeHtml(dist.nameBn)} জেলা</span>
          <span class="text-xs text-[var(--text-muted)] hidden sm:inline">${escapeHtml(dist.nameEn)}</span>
        </div>
        <div class="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums shrink-0">
          <span>${toBnDigits(dist.upazilas.length)} উপজেলা${localityItemTotal > 0 ? ` · ${toBnDigits(localityItemTotal)} এলাকা` : ''}</span>
          ${icons.chevronDown('w-3.5 h-3.5')}
        </div>
      </summary>
      <div class="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]/20 space-y-3 text-xs">
        ${
          cities.length > 0
            ? `
          <div class="leading-relaxed">
            <span class="text-[var(--text-muted)] font-medium mr-2">সিটি ও পৌরসভা:</span>
            <span class="text-[var(--text-primary)]">${cities.map((c) => escapeHtml(c)).join(' · ')}</span>
          </div>`
            : ''
        }
        <div>
          <div class="text-[var(--text-muted)] font-medium mb-1.5">উপজেলাসমূহ (${toBnDigits(shownUpazilas.length)}):</div>
          <div class="flex flex-wrap gap-1.5">
            ${shownUpazilas
              .map(
                (u) => `
              <a
                href="/search?q=${encodeURIComponent(u)}"
                data-link
                class="px-2.5 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-reading)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)] transition-colors"
              >
                ${escapeHtml(u)}
              </a>`,
              )
              .join('')}
          </div>
        </div>

        ${
          (shownLocalities.length > 0 ? shownLocalities : localities).length > 0
            ? `
          <div class="pt-2.5 border-t border-[var(--border-hairline)]/60">
            <div class="text-[var(--text-muted)] font-medium mb-2">পৌরসভা, ইউনিয়ন ও উল্লেখযোগ্য এলাকা / গ্রাম:</div>
            <div class="space-y-2">
              ${(shownLocalities.length > 0 ? shownLocalities : localities)
                .map(
                  (grp) => `
                <div class="pl-3 border-l border-[var(--border-strong)]/70 leading-relaxed">
                  <span class="font-medium text-[var(--text-primary)]">${escapeHtml(grp.upazilaOrArea)}:</span>
                  <span class="text-[var(--text-secondary)] ml-1.5">${grp.items.map((item) => escapeHtml(item)).join(' · ')}</span>
                </div>`,
                )
                .join('')}
            </div>
          </div>`
            : ''
        }

        <div class="pt-1 text-right">
          <a href="/search?q=${encodeURIComponent(dist.nameBn)}" data-link class="text-[var(--accent-text)] font-medium hover:underline">
            ${escapeHtml(dist.nameBn)} (${escapeHtml(countryName)}) বিষয়ক প্রবন্ধ খুঁজুন →
          </a>
        </div>
      </div>
    </details>
  `;
}

function renderDivisionHtml(div: AdminDivision, countryName: string, norm: string): string {
  const autoOpen = Boolean(norm && divisionMatches(div, norm));
  const distList = norm
    ? div.districts.filter(
        (d) =>
          districtMatches(d, norm) ||
          normalizeBn(div.nameBn).includes(norm) ||
          normalizeBn(div.nameEn).includes(norm),
      )
    : div.districts;
  const shownDists = distList.length > 0 ? distList : div.districts;
  const totalUpazilas = div.districts.reduce((acc, d) => acc + d.upazilas.length, 0);

  return `
    <details ${autoOpen ? 'open' : ''} class="rounded-lg border border-[var(--border-strong)]/60 bg-[var(--bg-surface)]/40 overflow-hidden">
      <summary class="px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-sm hover:bg-[var(--bg-surface)] list-none">
        <div class="flex flex-wrap items-baseline gap-x-2 min-w-0">
          <span class="font-editorial font-semibold text-[var(--text-primary)]">${escapeHtml(div.nameBn)}</span>
          <span class="text-xs text-[var(--text-muted)]">${escapeHtml(div.nameEn)}</span>
        </div>
        <div class="flex items-center gap-2.5 text-xs text-[var(--text-muted)] tabular-nums shrink-0">
          <span>${toBnDigits(div.districts.length)} জেলা · ${toBnDigits(totalUpazilas)} উপজেলা</span>
          ${icons.chevronDown('w-3.5 h-3.5')}
        </div>
      </summary>
      <div class="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
        ${div.hqCity ? `<p class="text-xs text-[var(--text-muted)] px-1">প্রধান শহর: <span class="text-[var(--text-primary)] font-medium">${escapeHtml(div.hqCity)}</span></p>` : ''}
        ${shownDists.map((d) => renderDistrictHtml(d, countryName, norm)).join('')}
      </div>
    </details>
  `;
}

function renderCountryHtml(country: CountryEntry, norm: string, openCountries: Set<string>): string {
  const hasDivisions = Boolean(country.divisions && country.divisions.length > 0);
  const autoOpen = Boolean(
    (norm && countryMatches(country, norm) && (hasDivisions || norm.length >= 2)) ||
      openCountries.has(country.iso),
  );
  const isBD = country.iso === 'BD';
  const statusLabel = getStatusInlineLabel(country);

  return `
    <details
      ${autoOpen ? 'open' : ''}
      data-country-iso="${escapeHtml(country.iso)}"
      class="rounded-xl border transition-colors overflow-hidden ${
        isBD
          ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)]/35'
          : 'border-[var(--border-hairline)] bg-[var(--bg-reading)]'
      }"
    >
      <summary class="px-4 py-3 cursor-pointer flex items-center justify-between gap-3 hover:bg-[var(--bg-surface)]/55 list-none">
        <div class="flex items-center gap-3 min-w-0">
          <span class="font-mono text-[11px] text-[var(--text-muted)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 px-1.5 py-0.5 rounded shrink-0">
            ${escapeHtml(country.iso)}
          </span>
          <div class="min-w-0">
            <div class="flex flex-wrap items-baseline gap-x-2">
              <span class="font-medium text-sm text-[var(--text-primary)]">${escapeHtml(country.nameBn)}</span>
              <span class="text-xs text-[var(--text-muted)]">${escapeHtml(country.nameEn)}</span>
            </div>
            <div class="text-xs text-[var(--text-muted)]">
              ${country.status === 'special_region' ? 'প্রধান কেন্দ্র' : 'রাজধানী'}: ${escapeHtml(country.capitalBn)}${statusLabel ? ` <span aria-hidden="true">·</span> <span class="text-[var(--text-secondary)]">${escapeHtml(statusLabel)}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="flex items-center gap-2 text-xs text-[var(--text-muted)] shrink-0">
          ${
            isBD
              ? `<span class="text-[var(--accent-text)] font-medium hidden sm:inline">৮ বিভাগ · ৬৪ জেলা · ৪৯৫ উপজেলা</span>`
              : hasDivisions
                ? `<span class="hidden sm:inline">${toBnDigits(country.divisions!.length)} অঞ্চল বা রাজ্য</span>`
                : country.cities?.length
                  ? `<span class="hidden sm:inline">${toBnDigits(country.cities.length)} শহর</span>`
                  : ''
          }
          ${icons.chevronDown('w-4 h-4')}
        </div>
      </summary>

      <div class="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-3">
        ${
          country.cities && country.cities.length > 0
            ? `
          <div class="text-xs leading-relaxed">
            <span class="text-[var(--text-muted)] font-medium mr-2">প্রধান শহরসমূহ:</span>
            <span class="text-[var(--text-primary)]">${country.cities.map((c) => escapeHtml(c)).join(' · ')}</span>
          </div>`
            : ''
        }

        ${
          isBD
            ? `<p class="text-xs text-[var(--text-secondary)] bg-[var(--bg-surface)]/45 border border-[var(--border-hairline)] rounded-lg px-3.5 py-2.5 leading-relaxed">
                বাংলাদেশের সম্পূর্ণ ৮টি বিভাগ, ৬৪টি জেলা ও ৪৯৫টি উপজেলা নিচে যুক্ত আছে। প্রতিটি গুরুত্বপূর্ণ জেলার ভেতরে যাচাইকৃত পৌরসভা, ইউনিয়ন ও উল্লেখযোগ্য এলাকা/গ্রামসমূহ সাজিয়ে দেওয়া হয়েছে।
              </p>`
            : ''
        }

        ${
          hasDivisions
            ? `
          <div class="space-y-2 pt-1">
            <div class="text-xs font-medium text-[var(--text-secondary)]">প্রশাসনিক বিভাগ / রাজ্য, জেলা, উপজেলা ও এলাকা:</div>
            ${country.divisions!.map((div) => renderDivisionHtml(div, country.nameBn, norm)).join('')}
          </div>`
            : `
          <div class="text-xs text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
            <span>প্রধান শহর: ${escapeHtml(country.capitalBn)} (${escapeHtml(country.capitalEn)})</span>
            <a href="/search?q=${encodeURIComponent(country.nameBn)}" data-link class="text-[var(--accent-text)] font-medium hover:underline">
              ${escapeHtml(country.nameBn)} বিষয়ক প্রবন্ধ খুঁজুন →
            </a>
          </div>`
        }
      </div>
    </details>
  `;
}

function renderContinentsHtml(
  query: string,
  statusFilter: StatusFilter,
  openContinents: Set<string>,
  openCountries: Set<string>,
): string {
  const norm = normalizeBn(query);
  const autoOpenContinent = Boolean(norm || statusFilter !== 'all');

  const html = CONTINENTS.map((cont, idx) => {
    const allCountries = getCountriesByContinent(cont.id).filter((c) =>
      matchesStatusFilter(c, statusFilter),
    );
    if (allCountries.length === 0) return '';

    const contMatch =
      !norm || normalizeBn(cont.nameBn).includes(norm) || normalizeBn(cont.nameEn).includes(norm);
    const filteredCountries = contMatch
      ? allCountries
      : allCountries.filter((c) => countryMatches(c, norm));

    if (norm && !contMatch && filteredCountries.length === 0) return '';
    const isOpen = autoOpenContinent || openContinents.has(cont.id);

    return `
      <section
        class="pillar-accordion rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden transition-all"
        data-continent-id="${escapeHtml(cont.id)}"
        data-open="${isOpen ? 'true' : 'false'}"
      >
        <button
          type="button"
          data-continent-toggle="${escapeHtml(cont.id)}"
          aria-expanded="${isOpen ? 'true' : 'false'}"
          aria-controls="continent-panel-${escapeHtml(cont.id)}"
          class="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[var(--bg-surface)]/50 transition-colors cursor-pointer"
        >
          <div class="flex items-start gap-3.5 min-w-0 flex-1">
            <span class="font-mono text-xs tabular-nums text-[var(--accent-text)] bg-[var(--accent-soft)] px-2.5 py-1 rounded-md shrink-0 mt-0.5">
              ${toBnDigits(String(idx + 1).padStart(2, '0'))}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-baseline gap-x-2.5">
                <h2 class="font-editorial text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug">
                  ${escapeHtml(cont.nameBn)}
                </h2>
                <span class="text-xs text-[var(--text-muted)]">${escapeHtml(cont.nameEn)}</span>
              </div>
              <p class="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                ${escapeHtml(cont.description)}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs tabular-nums text-[var(--accent-text)] font-medium whitespace-nowrap">
              ${toBnDigits(filteredCountries.length)}টি দেশ ও অঞ্চল
            </span>
            <span class="w-8 h-8 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 flex items-center justify-center text-[var(--text-secondary)] pillar-accordion-chevron shrink-0">
              ${icons.chevronDown('w-4 h-4')}
            </span>
          </div>
        </button>

        <div
          id="continent-panel-${escapeHtml(cont.id)}"
          class="${isOpen ? '' : 'hidden'} border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/25 p-4 sm:p-5 space-y-2.5"
        >
          ${filteredCountries.map((c) => renderCountryHtml(c, norm, openCountries)).join('')}
        </div>
      </section>
    `;
  })
    .filter(Boolean)
    .join('');

  return (
    html ||
    renderEmptyState(
      'কোনো মহাদেশ, দেশ বা স্থান পাওয়া যায়নি',
      'বাংলা বা ইংরেজি বানান পরিবর্তন করে অথবা ফিল্টার বদলে আবার চেষ্টা করুন।',
    )
  );
}

export function bindWorldPageEvents(
  onNavigate: (url: string) => void,
  params?: URLSearchParams,
): void {
  const input = document.getElementById('world-search-input') as HTMLInputElement | null;
  const container = document.getElementById('world-continents-container');
  const statusEl = document.getElementById('world-status-text');
  const jumpBd = document.getElementById('world-jump-bd');
  const expandAll = document.getElementById('world-expand-all');
  const collapseAll = document.getElementById('world-collapse-all');
  const statusTabs = document.querySelectorAll<HTMLButtonElement>('[data-world-status-tab]');
  if (!input || !container) return;

  const initialCountry = (params?.get('country') || '').toUpperCase();
  const initialContinent =
    params?.get('continent') ||
    (initialCountry ? COUNTRIES.find((c) => c.iso === initialCountry)?.continentId || '' : '');
  const openContinents = new Set<string>(initialContinent ? [initialContinent] : ['asia']);
  const openCountries = new Set<string>(initialCountry ? [initialCountry] : []);
  let currentStatus: StatusFilter = 'all';

  const updateTabStyles = () => {
    statusTabs.forEach((tab) => {
      const active = (tab.dataset.worldStatusTab as StatusFilter) === currentStatus;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.className = active
        ? 'pb-3 border-b-2 border-[var(--accent)] text-[var(--text-primary)] font-medium cursor-pointer whitespace-nowrap transition-colors'
        : 'pb-3 border-b-2 border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap transition-colors';
    });
  };

  const wireHandlers = () => {
    container.querySelectorAll<HTMLButtonElement>('[data-continent-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.continentToggle || '';
        const sec = btn.closest('.pillar-accordion') as HTMLElement | null;
        const panel = document.getElementById(`continent-panel-${id}`);
        if (!sec || !panel) return;
        const nextOpen = sec.dataset.open !== 'true';
        sec.dataset.open = nextOpen ? 'true' : 'false';
        btn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        panel.classList.toggle('hidden', !nextOpen);
        if (nextOpen) openContinents.add(id);
        else openContinents.delete(id);
      });
    });

    container.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const href = a.getAttribute('href');
        if (!href || !href.startsWith('/')) return;
        e.preventDefault();
        onNavigate(href);
      });
    });
  };

  const refresh = () => {
    container.innerHTML = renderContinentsHtml(
      input.value,
      currentStatus,
      openContinents,
      openCountries,
    );
    if (statusEl) {
      const cCount = container.querySelectorAll('.pillar-accordion').length;
      const countryCount = container.querySelectorAll('details[data-country-iso]').length;
      statusEl.textContent = `প্রদর্শিত: ${toBnDigits(cCount)}টি মহাদেশ · ${toBnDigits(countryCount)}টি দেশ ও অঞ্চল`;
    }
    wireHandlers();
  };

  input.addEventListener('input', refresh);

  statusTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      currentStatus = (tab.dataset.worldStatusTab as StatusFilter) || 'all';
      updateTabStyles();
      refresh();
    });
  });

  jumpBd?.addEventListener('click', () => {
    input.value = '';
    currentStatus = 'all';
    updateTabStyles();
    openContinents.clear();
    openContinents.add('asia');
    openCountries.clear();
    openCountries.add('BD');
    refresh();
    const bdEl = container.querySelector('details[data-country-iso="BD"]');
    bdEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  expandAll?.addEventListener('click', () => {
    CONTINENTS.forEach((c) => openContinents.add(c.id));
    refresh();
  });

  collapseAll?.addEventListener('click', () => {
    input.value = '';
    currentStatus = 'all';
    updateTabStyles();
    openContinents.clear();
    openCountries.clear();
    refresh();
  });

  wireHandlers();

  if (initialCountry === 'BD') {
    setTimeout(() => {
      container
        .querySelector('details[data-country-iso="BD"]')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }
}
