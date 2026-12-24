import type {
  AccentPreset,
  Author,
  FooterColumn,
  HomeSectionConfig,
  NavLink,
  PoemItem,
  Pillar,
  Post,
  SeriesItem,
  Topic,
  SiteSettings,
  SocialLink,
  SocialPlatform,
} from '../types';
import {
  addMediaItem,
  addPillar,
  addTopic,
  archivePost,
  deleteMediaItem,
  deleteMessage,
  deleteAuthor,
  deletePillar,
  deletePost,
  deleteTopic,
  exportDatabaseJson,
  exportTaxonomySqlSeed,
  getDb,
  getPillarById,
  getPostCountByPillar,
  getPostCountByTopic,
  getTopicById,
  getTrashedPostIds,
  markMessageRead,
  resetDemoDatabase,
  restorePost,
  savePoems,
  saveSeriesList,
  togglePostFeatured,
  togglePostPublish,
  trashPost,
  updateMediaAlt,
  updatePillar,
  updateSettings,
  updateTopic,
  upsertAuthor,
  upsertPost,
  flushRemoteWrites,
  initializeRemoteData,
} from '../services/dataStore';
import {
  DEFAULT_DEMO_EMAIL,
  DEFAULT_DEMO_PASS,
  OWNER_ADMIN_EMAIL,
  getAdminSession,
  isLocalPreviewAuth,
  isOwnerAdminEmail,
  loginAdmin,
  logoutAdmin,
} from '../services/authService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  DEFAULT_ANNOUNCEMENT,
  DEFAULT_FOOTER_LINKS,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_NAV_LINKS,
  getAnnouncement,
  getCustomPages,
  getFooterChrome,
  getFooterLinks,
  getHeaderChrome,
  getHeroChrome,
  getHomeSections,
  getNavLinks,
  getSeoConfig,
  isPillarsMenuVisible,
  isWorldMenuVisible,
  SECTION_LABELS,
  SOCIAL_LABELS,
} from '../services/siteChrome';
import { INITIAL_SETTINGS } from '../data/samplePosts';
import { uploadPodcastAudio } from '../services/remoteStore';
import { icons } from '../components/icons';
import { showToast } from '../components/ui';
import {
  calculateReadingStats,
  cleanPastedHtml,
  escapeHtml,
  formatDhakaDate,
  formatViewCount,
  fromDhakaInputValue,
  normalizeBn,
  processImageUpload,
  sanitizeArticleHtml,
  toBnDigits,
  toDhakaInputValue,
  updateDocumentMeta,
} from '../utils/format';

export type AdminTab =
  | 'overview'
  | 'articles'
  | 'editor'
  | 'taxonomy'
  | 'media'
  | 'authors'
  | 'comments'
  | 'messages'
  | 'pages'
  | 'site'
  | 'settings'
  | 'import'
  | 'series'
  | 'poems'
  | 'calendar'
  | 'analytics';

let activeTab: AdminTab = 'overview';
let editingAuthorId: string | null = null;
let editingPageId: string | null = null;
const AUTHOR_ROLES: Author['role'][] = ['writer', 'editor', 'admin'];
const POST_STATUS_LABEL: Record<Post['status'], string> = {
  published: 'প্রকাশিত',
  draft: 'খসড়া',
  pending: 'পর্যালোচনাধীন',
  scheduled: 'নির্ধারিত',
  archived: 'আর্কাইভে',
};
const POST_STATUS_STYLE: Record<Post['status'], string> = {
  published: 'text-[var(--status-success)]',
  draft: 'text-[var(--status-warn)]',
  pending: 'text-[var(--accent-text)]',
  scheduled: 'text-[var(--text-secondary)]',
  archived: 'text-[var(--text-muted)]',
};
let editingPostId: string | null = null;
let articleFilter: 'all' | Post['status'] | 'featured' | 'trash' = 'all';
let articleSearch = '';
let articlePillarFilter = 'all';
let taxonomyPreset: 'pillars' | 'topics' = 'pillars';
let adminNavOpen = false;
let taxonomyPillarFilter = '';
let taxonomySearch = '';
let pendingDeletePostId: string | null = null;
let overviewTrendDays: 7 | 30 = 7;

export function setAdminTab(tab: AdminTab, postId: string | null = null): void {
  activeTab = tab;
  editingPostId = postId;
}

/** Protected Admin Login View (/admin/login) */
export function renderAdminLoginPage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `সম্পাদক লগইন • ${settings.siteName}`,
    description: 'সংরক্ষিত সম্পাদক প্যানেল প্রবেশদ্বার।',
    robots: 'noindex, nofollow',
  });

  const localPreviewCredentials = import.meta.env.DEV && !isSupabaseConfigured()
    ? `<div class="mt-6 pt-5 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)] space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="font-medium text-[var(--text-secondary)]">স্থানীয় প্রিভিউ তথ্য</span>
          <button type="button" id="fill-demo-creds" class="text-[var(--accent-text)] font-medium hover:underline cursor-pointer">তথ্য বসিয়ে নিন</button>
        </div>
        <p class="font-mono text-[11px] leading-relaxed">ইমেইল: ${escapeHtml(DEFAULT_DEMO_EMAIL)}<br />পাসওয়ার্ড: ${escapeHtml(DEFAULT_DEMO_PASS)}</p>
        <p class="leading-relaxed">এই তথ্য কেবল স্থানীয় development preview-এর জন্য।</p>
      </div>`
    : '';

  return `
    <div class="page-enter max-w-md mx-auto px-4 py-16 lg:py-24">
      <div class="p-7 sm:p-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] shadow-[var(--shadow-soft)]">
        <div class="mb-6 pb-5 border-b border-[var(--border-hairline)]">
          <div class="flex items-center gap-2 text-xs font-medium text-[var(--accent-text)] mb-2">
            ${icons.shield('w-4 h-4')}
            <span>সংরক্ষিত প্রবেশদ্বার</span>
          </div>
          <h1 class="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">সম্পাদক প্যানেল লগইন</h1>
          <p class="text-sm text-[var(--text-secondary)] mt-1">প্রবন্ধ, ১২টি স্তম্ভ, ১৪০টি বিষয় ও মিডিয়া ব্যবস্থাপনার জন্য প্রবেশ করুন।</p>
        </div>

        <div id="admin-login-error" class="hidden mb-4 p-3 rounded-lg bg-[var(--status-error-bg)] border border-[var(--status-error)]/30 text-sm text-[var(--text-primary)]"></div>

        <form id="admin-login-form" class="space-y-4">
          <div>
            <label for="login-email" class="block text-sm font-medium mb-1.5">ইমেইল ঠিকানা</label>
            <input id="login-email" type="email" value="${escapeHtml(OWNER_ADMIN_EMAIL)}" required autocomplete="username" placeholder="আপনার Admin ইমেইল" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
            <p class="mt-1.5 text-[11px] text-[var(--text-muted)]">শুধু মালিকের অ্যাকাউন্ট দিয়ে প্রবেশ করা যায় — অন্য কোনো ইমেইল গ্রহণ করা হয় না।</p>
          </div>
          <div>
            <label for="login-password" class="block text-sm font-medium mb-1.5">পাসওয়ার্ড</label>
            <input id="login-password" type="password" required autocomplete="current-password" placeholder="••••••••" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
          </div>
          <button type="submit" class="w-full h-11 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer">
            প্রবেশ করুন
          </button>
        </form>

        ${localPreviewCredentials}
      </div>
    </div>
  `;
}

export function bindAdminLoginEvents(navigate: (url: string) => void): void {
  const form = document.getElementById('admin-login-form') as HTMLFormElement | null;
  const emailEl = document.getElementById('login-email') as HTMLInputElement | null;
  const passEl = document.getElementById('login-password') as HTMLInputElement | null;
  const errEl = document.getElementById('admin-login-error');

  document.getElementById('fill-demo-creds')?.addEventListener('click', () => {
    if (emailEl) emailEl.value = DEFAULT_DEMO_EMAIL;
    if (passEl) passEl.value = DEFAULT_DEMO_PASS;
  });

  if (emailEl && !emailEl.value) emailEl.value = OWNER_ADMIN_EMAIL;
  window.setTimeout(() => passEl?.focus(), 60);

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!emailEl || !passEl || !errEl) return;
    if (!isLocalPreviewAuth() && !isOwnerAdminEmail(emailEl.value)) {
      errEl.textContent = `শুধু মালিকের অ্যাকাউন্ট (${OWNER_ADMIN_EMAIL}) দিয়ে প্রবেশ করা যায়।`;
      errEl.classList.remove('hidden');
      emailEl.focus();
      return;
    }
    errEl.classList.add('hidden');
    const res = await loginAdmin(emailEl.value, passEl.value);
    if (!res.ok) {
      errEl.textContent = res.error || 'লগইন ব্যর্থ হয়েছে।';
      errEl.classList.remove('hidden');
      passEl.value = '';
      passEl.focus();
      return;
    }
    try {
      await initializeRemoteData();
      showToast('সম্পাদক প্যানেলে স্বাগতম।', 'success');
      navigate('/admin');
    } catch (error) {
      showToast(`ডেটাবেস লোড করা যায়নি: ${(error as Error).message}`, 'error');
    }
  });
}

/** Main Protected Admin Dashboard (/admin) */
export function renderAdminDashboard(): string {
  const session = getAdminSession();
  const { settings, messages } = getDb();
  const unreadCount = messages.filter((m) => !m.isRead).length;

  updateDocumentMeta({
    title: `সম্পাদক প্যানেল • ${settings.siteName}`,
    description: 'কনটেন্ট, স্তম্ভ, বিষয়, মিডিয়া ও সেটিংস ব্যবস্থাপনা।',
    robots: 'noindex, nofollow',
  });

  const db = getDb();
  const trashedIds = new Set(getTrashedPostIds());
  const countBy = (status: Post['status']) => db.posts.filter((post) => post.status === status).length;
  const archivedCount = db.posts.filter((post) => post.status === 'archived' && !trashedIds.has(post.id)).length;
  const seriesCount = (settings.seriesList || []).length;
  const poemCount = (settings.poems || []).length;
  const navGroups: {
    title: string;
    items: {
      id: AdminTab;
      label: string;
      filter?: (typeof articleFilter);
      preset?: 'pillars' | 'topics';
      count?: number;
    }[];
  }[] = [
    {
      title: 'প্রধান',
      items: [
        { id: 'overview', label: 'ওভারভিউ' },
        { id: 'editor', label: editingPostId ? 'সম্পাদনা' : '+ নতুন কনটেন্ট' },
        { id: 'articles', label: 'সব কনটেন্ট', count: db.posts.length },
      ],
    },
    {
      title: 'প্রকাশনা ওয়ার্কফ্লো',
      items: [
        { id: 'articles', filter: 'published', label: 'প্রকাশিত', count: countBy('published') },
        { id: 'articles', filter: 'draft', label: 'খসড়া', count: countBy('draft') },
        { id: 'articles', filter: 'scheduled', label: 'শিডিউল্ড', count: countBy('scheduled') },
        { id: 'articles', filter: 'pending', label: 'পর্যালোচনা', count: countBy('pending') },
        { id: 'articles', filter: 'archived', label: 'আর্কাইভ', count: archivedCount },
        { id: 'articles', filter: 'trash', label: 'ট্রাশ', count: trashedIds.size },
      ],
    },
    {
      title: 'বিভাগ ও লাইব্রেরি',
      items: [
        { id: 'media', label: 'মিডিয়া লাইব্রেরি', count: db.media.length },
        { id: 'import', label: 'বাল্ক ইম্পোর্ট' },
        { id: 'taxonomy', preset: 'pillars', label: 'ক্যাটাগরি', count: db.pillars.length },
        { id: 'taxonomy', preset: 'topics', label: 'ট্যাগ', count: db.topics.length },
        { id: 'authors', label: 'লেখক', count: (db.authors || []).length },
        { id: 'series', label: 'সিরিজ ও অডিও', count: seriesCount },
        { id: 'poems', label: 'কবিতা ও মুক্তা', count: poemCount },
        { id: 'pages', label: 'পাতা', count: (settings.customPages || []).length },
      ],
    },
    {
      title: 'পর্যবেক্ষণ ও সেটিংস',
      items: [
        { id: 'calendar', label: 'ক্যালেন্ডার' },
        { id: 'analytics', label: 'অ্যানালিটিক্স' },
        { id: 'comments', label: 'মন্তব্য' },
        { id: 'messages', label: 'বার্তা', count: unreadCount },
        { id: 'site', label: 'সাইট ও নেভিগেশন' },
        { id: 'settings', label: 'CMS সেটিংস' },
      ],
    },
  ];

  let bodyHtml = '';
  if (activeTab === 'overview') bodyHtml = renderOverviewTab();
  else if (activeTab === 'articles') bodyHtml = renderArticlesTab();
  else if (activeTab === 'editor') bodyHtml = renderEditorTab();
  else if (activeTab === 'taxonomy') bodyHtml = renderTaxonomyTab();
  else if (activeTab === 'media') bodyHtml = renderMediaTab();
  else if (activeTab === 'authors') bodyHtml = renderAuthorsTab();
  else if (activeTab === 'comments') bodyHtml = renderCommentsTab();
  else if (activeTab === 'messages') bodyHtml = renderMessagesTab();
  else if (activeTab === 'pages') bodyHtml = renderPagesTab();
  else if (activeTab === 'site') bodyHtml = renderSiteTab();
  else if (activeTab === 'settings') bodyHtml = renderSettingsTab();
  else if (activeTab === 'import') bodyHtml = renderImportTab();
  else if (activeTab === 'series') bodyHtml = renderSeriesTab();
  else if (activeTab === 'poems') bodyHtml = renderPoemsTab();
  else if (activeTab === 'calendar') bodyHtml = renderCalendarTab();
  else if (activeTab === 'analytics') bodyHtml = renderAnalyticsTab();

  return `
    <div class="page-enter bg-[#F6FAF7] dark:bg-transparent min-h-[calc(100vh-4rem)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <!-- Top Admin Bar -->
      <div class="pb-6 mb-6 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p class="text-xs text-[var(--text-muted)]">সম্পাদক প্যানেল · ${escapeHtml(session?.displayName || 'মালিক')} (${escapeHtml(session?.email || '')})</p>
          <h1 class="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-0.5">
            ${escapeHtml(settings.siteName)} • কনটেন্ট ব্যবস্থাপনা
          </h1>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-admin-new-post class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 cursor-pointer whitespace-nowrap">
            ${icons.plus('w-4 h-4')}
            <span>নতুন প্রবন্ধ</span>
          </button>
          <button type="button" id="admin-logout-btn" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-sm font-medium hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap">
            ${icons.logout('w-4 h-4')}
            <span>প্রস্থান</span>
          </button>
        </div>
      </div>

      <!-- Mobile trigger for the sidebar drawer -->
      <div class="lg:hidden flex items-center justify-between gap-3 mb-4">
        <button type="button" id="admin-nav-toggle" aria-expanded="${adminNavOpen}" aria-controls="admin-nav" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm font-medium cursor-pointer">
          ${icons.menu('w-4 h-4')}
          <span>সম্পাদক মেনু</span>
        </button>
        <span class="text-xs text-[var(--text-muted)]">${toBnDigits(navGroups.reduce((sum, group) => sum + group.items.length, 0))}টি মডিউল</span>
      </div>

      <!-- Layout: Sidebar (drawer on mobile) + Content Workspace -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        ${adminNavOpen ? '<div id="admin-nav-overlay" class="fixed inset-0 z-30 bg-black/40 lg:hidden"></div>' : ''}
        <nav id="admin-nav" aria-label="সম্পাদক মেনু" class="${adminNavOpen ? 'fixed top-0 left-0 z-40 h-[100dvh] w-72 max-w-[85vw] overflow-y-auto overscroll-contain bg-[var(--bg-canvas)] p-4 shadow-2xl flex flex-col gap-0.5' : 'hidden'} lg:static lg:inset-auto lg:z-auto lg:w-auto lg:max-w-none lg:overflow-visible lg:bg-transparent lg:p-0 lg:shadow-none lg:flex lg:col-span-3 lg:flex-col lg:gap-0">
          <div class="lg:hidden flex items-center justify-between pb-3 mb-2 border-b border-[var(--border-hairline)]">
            <span class="text-sm font-semibold text-[var(--text-primary)]">সম্পাদক মেনু</span>
            <button type="button" id="admin-nav-close" class="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">বন্ধ করুন</button>
          </div>
          ${navGroups
            .map(
              (group) => `
          <div class="contents lg:block">
            <p class="hidden lg:block px-2.5 pt-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#6B8F7C] first:pt-1">${escapeHtml(group.title)}</p>
            ${group.items
              .map((item) => {
                // A workflow row stays lit only while the articles tab shows that status,
                // and the category/tag rows only while the taxonomy tab shows that preset.
                const active = item.filter
                  ? activeTab === item.id && articleFilter === item.filter
                  : item.preset
                    ? activeTab === item.id && taxonomyPreset === item.preset
                    : activeTab === item.id &&
                      !(item.id === 'articles' && articleFilter !== 'all') &&
                      !(item.id === 'taxonomy');
                return `
            <button
              type="button"
              data-admin-tab="${item.id}"
              ${item.filter ? `data-art-preset="${item.filter}"` : ''}
              ${item.preset ? `data-tax-preset="${item.preset}"` : ''}
              aria-current="${active ? 'page' : 'false'}"
              class="group flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium text-left whitespace-nowrap shrink-0 transition-colors cursor-pointer w-full ${
                active
                  ? 'bg-[#1B4332] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:bg-[#1B4332]/8 hover:text-[#1B4332]'
              }"
            >
              <span class="truncate">${escapeHtml(item.label)}</span>
              ${
                item.count !== undefined
                  ? `<span class="ml-auto pl-2 text-[11px] tabular-nums ${active ? 'text-white/80' : 'text-[var(--text-muted)]'}">${toBnDigits(item.count)}</span>`
                  : ''
              }
            </button>`;
              })
              .join('')}
          </div>`,
            )
            .join('')}
        </nav>

        <section class="lg:col-span-9 min-w-0">
          ${bodyHtml}
        </section>
      </div>
      </div>
    </div>
  `;
}

const QUICK_IDEAS_KEY = 'porishor_quick_ideas_v1';

interface QuickIdea {
  id: string;
  title: string;
  note: string;
  createdAt: string;
}

const CHECKLIST_KEY = 'porishor_editorial_checklist_v1';

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

function readChecklist(): ChecklistItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHECKLIST_KEY) || '[]');
    return Array.isArray(parsed) ? (parsed as ChecklistItem[]) : [];
  } catch {
    return [];
  }
}

function writeChecklist(items: ChecklistItem[]): void {
  try {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {}
}

function readQuickIdeas(): QuickIdea[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(QUICK_IDEAS_KEY) || '[]');
    return Array.isArray(parsed) ? (parsed as QuickIdea[]) : [];
  } catch {
    return [];
  }
}

function writeQuickIdeas(ideas: QuickIdea[]): void {
  try {
    localStorage.setItem(QUICK_IDEAS_KEY, JSON.stringify(ideas.slice(0, 20)));
  } catch {}
}

/** Sums the stored per-day view records into a dense series ending today. */
function buildViewSeries(days: number): { day: string; count: number }[] {
  const db = getDb();
  const totals = new Map<string, number>();
  for (const record of db.dailyViews) {
    totals.set(record.day, (totals.get(record.day) || 0) + record.count);
  }
  const series: { day: string; count: number }[] = [];
  const now = new Date();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getTime() - offset * 86400000);
    const key = date.toISOString().slice(0, 10);
    series.push({ day: key, count: totals.get(key) || 0 });
  }
  return series;
}

function renderTrendChart(days: number): string {
  const series = buildViewSeries(days);
  const peak = Math.max(1, ...series.map((point) => point.count));
  const width = 640;
  const height = 160;
  const step = series.length > 1 ? width / (series.length - 1) : width;
  const points = series.map((point, index) => {
    const x = Math.round(index * step);
    const y = Math.round(height - (point.count / peak) * (height - 16) - 8);
    return `${x},${y}`;
  });
  const total = series.reduce((acc, point) => acc + point.count, 0);

  return `
    <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 class="font-editorial text-lg font-semibold">পাঠকপ্রবাহ</h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">শেষ ${toBnDigits(days)} দিনে মোট ${formatViewCount(total)}</p>
        </div>
        <div class="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] p-0.5">
          ${[7, 30]
            .map(
              (span) => `
            <button type="button" data-trend-days="${span}" class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
              span === days ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
            }">${toBnDigits(span)} দিন</button>`,
            )
            .join('')}
        </div>
      </div>
      ${
        total === 0
          ? `<p class="py-10 text-center text-xs text-[var(--text-muted)]">এই সময়ে কোনো পাঠ রেকর্ড হয়নি। প্রথম পাঠের পর গ্রাফটি তৈরি হবে।</p>`
          : `<svg viewBox="0 0 ${width} ${height}" class="w-full h-40" role="img" aria-label="দৈনিক পাঠসংখ্যার রেখাচিত্র">
              <polyline fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${points.join(' ')}" />
              ${series
                .map((point, index) => {
                  const [x, y] = points[index].split(',');
                  return `<circle cx="${x}" cy="${y}" r="2.5" fill="var(--accent)"><title>${escapeHtml(point.day)}: ${toBnDigits(point.count)}</title></circle>`;
                })
                .join('')}
            </svg>
            <div class="mt-2 flex justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
              <span>${escapeHtml(series[0]?.day.slice(5) || '')}</span>
              <span>সর্বোচ্চ ${toBnDigits(peak)} / দিন</span>
              <span>${escapeHtml(series[series.length - 1]?.day.slice(5) || '')}</span>
            </div>`
      }
    </div>`;
}

function renderOverviewTab(): string {
  const checklist = readChecklist();
  const db = getDb();
  const published = db.posts.filter((p) => p.status === 'published');
  const drafts = db.posts.filter((p) => p.status === 'draft');
  const totalViews = db.posts.reduce((acc, p) => acc + p.totalViews, 0);
  const withAudio = published.filter((p) => Boolean(p.audioUrl));
  const authors = new Set([
    ...(db.authors || []).map((a) => a.name),
    ...db.posts.map((p) => p.authorName),
  ].filter(Boolean));
  const ideas = readQuickIdeas();
  const trend = buildViewSeries(overviewTrendDays);
  const unreadMessages = db.messages.filter((m) => !m.isRead).length;

  const kpis = [
    { label: 'প্রকাশিত লেখা', value: published.length, note: 'সাইটে দৃশ্যমান' },
    { label: 'খসড়া', value: drafts.length, note: 'প্রকাশের অপেক্ষায়' },
    { label: 'শিডিউলড পোস্ট', value: 0, note: 'সময়সূচি ফিচার এখনো নেই' },
    { label: 'পর্যালোচনা', value: 0, note: 'পর্যালোচনা অবস্থা এখনো নেই' },
    { label: 'মোট কবিতা', value: 0, note: 'কবিতা টাইপ এখনো নেই' },
    { label: 'অডিও সিরিজ', value: withAudio.length, note: 'অডিওসহ প্রকাশিত' },
    { label: 'মিডিয়া ফাইল', value: db.media.length, note: 'লাইব্রেরিতে' },
    { label: 'মোট লেখক', value: authors.size, note: 'লেখকের নাম অনুযায়ী' },
  ];

  const recentlyTouched = [...db.posts]
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
    .slice(0, 6);
  const topPosts = [...published].sort((a, b) => b.totalViews - a.totalViews).slice(0, 5);
  const recentMessages = [...db.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
  const missingCover = drafts.filter((p) => !p.coverImageUrl).length;
  const missingSummary = db.posts.filter((p) => !p.summary.trim()).length;

  return `
    <div class="space-y-8">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        ${kpis
          .map(
            (kpi) => `
          <div class="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
            <div class="text-xs text-[var(--text-muted)]">${escapeHtml(kpi.label)}</div>
            <div class="font-editorial text-2xl font-bold tabular-nums mt-1">${toBnDigits(kpi.value)}</div>
            <div class="text-[11px] text-[var(--text-muted)] mt-1">${escapeHtml(kpi.note)}</div>
          </div>`,
          )
          .join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="lg:col-span-2">${renderTrendChart(overviewTrendDays)}</div>
        <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
          <h2 class="font-editorial text-lg font-semibold">ট্রাফিক সোর্স</h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">রেফারার অনুযায়ী ভিজিটের ভাগ</p>
          <div class="mt-4 rounded-lg border border-dashed border-[var(--border-strong)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
            এখনো কোনো সোর্স ডেটা নেই। ভিজিটের রেফারার সংরক্ষণ শুরু হলে এখানে Facebook, Google ও সরাসরি ভিজিটের অনুপাত দেখা যাবে।
          </div>
          <div class="mt-4 space-y-2 text-xs">
            <div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">মোট পাঠ (সর্বকালীন)</span><span class="tabular-nums font-medium">${formatViewCount(totalViews)}</span></div>
            <div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">গতকাল</span><span class="tabular-nums font-medium">${toBnDigits(trend[trend.length - 2]?.count || 0)}</span></div>
            <div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">আজ</span><span class="tabular-nums font-medium">${toBnDigits(trend[trend.length - 1]?.count || 0)}</span></div>
            <div class="flex items-center justify-between"><span class="text-[var(--text-muted)]">অপঠিত বার্তা</span><span class="tabular-nums font-medium">${toBnDigits(unreadMessages)}</span></div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
          <h2 class="font-editorial text-lg font-semibold">দ্রুত আইডিয়া</h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">লেখার ধারণা সঙ্গে সঙ্গে লিখে রাখুন — এই ব্রাউজারে সংরক্ষিত থাকে।</p>
          <form id="quick-idea-form" class="mt-3 space-y-2">
            <input id="quick-idea-title" type="text" required placeholder="শিরোনাম বা ধারণা" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
            <textarea id="quick-idea-note" rows="2" placeholder="সংক্ষিপ্ত নোট (ঐচ্ছিক)" class="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]"></textarea>
            <button type="submit" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium cursor-pointer hover:opacity-90">
              ${icons.plus('w-3.5 h-3.5')}<span>আইডিয়া রাখুন</span>
            </button>
          </form>
          <ul class="mt-4 space-y-2">
            ${
              ideas.length === 0
                ? `<li class="text-xs text-[var(--text-muted)]">এখনো কোনো আইডিয়া সংরক্ষিত নেই।</li>`
                : ideas
                    .map(
                      (idea) => `
              <li class="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-hairline)] px-3 py-2">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-[var(--text-primary)] truncate">${escapeHtml(idea.title)}</p>
                  ${idea.note ? `<p class="text-xs text-[var(--text-muted)] mt-0.5">${escapeHtml(idea.note)}</p>` : ''}
                </div>
                <button type="button" data-drop-idea="${escapeHtml(idea.id)}" class="shrink-0 text-[11px] text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer">মুছুন</button>
              </li>`,
                    )
                    .join('')
            }
          </ul>
        </div>

        <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
          <h2 class="font-editorial text-lg font-semibold">সম্পাদকীয় কাজ</h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">সাইটের বর্তমান অবস্থা থেকে তৈরি</p>
          <ul class="mt-3 space-y-2 text-sm">
            ${[
              { done: drafts.length === 0, text: `খসড়া প্রকাশের অপেক্ষায়: ${toBnDigits(drafts.length)}টি` },
              { done: missingCover === 0, text: `প্রচ্ছদ ছাড়া খসড়া: ${toBnDigits(missingCover)}টি` },
              { done: missingSummary === 0, text: `সারসংক্ষেপ ছাড়া লেখা: ${toBnDigits(missingSummary)}টি` },
              { done: unreadMessages === 0, text: `অপঠিত বার্তা: ${toBnDigits(unreadMessages)}টি` },
              { done: published.length > 0, text: `প্রকাশিত লেখা: ${toBnDigits(published.length)}টি` },
            ]
              .map(
                (item) => `
              <li class="flex items-start gap-2">
                <span class="mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full ${item.done ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]' : 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'}">
                  ${item.done ? icons.check('w-3 h-3') : icons.info('w-3 h-3')}
                </span>
                <span class="text-[var(--text-secondary)]">${escapeHtml(item.text)}</span>
              </li>`,
              )
              .join('')}
          </ul>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
          <h2 class="font-editorial text-lg font-semibold">আমার চেকলিস্ট</h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">সম্পাদকীয় কাজের তালিকা — টিক, যোগ ও মুছে ফেলা এই ব্রাউজারে সংরক্ষিত থাকে।</p>
          <form id="checklist-form" class="mt-3 flex gap-2">
            <input id="checklist-input" type="text" required placeholder="নতুন কাজ যোগ করুন" class="flex-1 h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
            <button type="submit" class="px-3.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium cursor-pointer hover:opacity-90">যোগ</button>
          </form>
          <ul class="mt-3 space-y-1.5">
            ${
              checklist.length === 0
                ? `<li class="text-xs text-[var(--text-muted)]">তালিকা খালি — উপরে একটি কাজ যোগ করুন।</li>`
                : checklist
                    .map(
                      (item) => `
              <li class="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2">
                <button type="button" data-checklist-toggle="${escapeHtml(item.id)}" aria-pressed="${item.done}" class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${item.done ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--bg-canvas)]' : 'border-[var(--border-strong)]'} cursor-pointer">
                  ${item.done ? icons.check('w-3 h-3') : ''}
                </button>
                <span class="flex-1 text-sm ${item.done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'}">${escapeHtml(item.text)}</span>
                <button type="button" data-checklist-del="${escapeHtml(item.id)}" class="text-[11px] text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer">মুছুন</button>
              </li>`,
                    )
                    .join('')
            }
          </ul>
        </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 class="font-editorial text-lg font-semibold">সর্বশেষ সম্পাদিত ও প্রকাশিত</h2>
          <button type="button" data-admin-tab="articles" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সব লেখা</button>
        </div>
        <ul class="divide-y divide-[var(--border-hairline)]">
          ${
            recentlyTouched.length === 0
              ? `<li class="px-5 py-6 text-xs text-[var(--text-muted)]">এখনো কোনো লেখা নেই।</li>`
              : recentlyTouched
                  .map((post) => {
                    const pillar = db.pillars.find((p) => p.id === post.pillarId);
                    return `
              <li class="px-5 py-3 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-[var(--text-primary)] truncate">${escapeHtml(post.title)}</p>
                  <p class="text-[11px] text-[var(--text-muted)] mt-0.5">
                    ${escapeHtml(post.authorName)} · ${escapeHtml(pillar?.nameBn || '')} · ${toBnDigits(post.readingMinutes)} মিনিট পাঠ
                  </p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-medium ${
                    post.status === 'published'
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                  }">${post.status === 'published' ? 'প্রকাশিত' : 'খসড়া'}</span>
                  <button type="button" data-edit-post="${escapeHtml(post.id)}" title="সম্পাদনা" aria-label="সম্পাদনা" class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-hairline)] hover:text-[var(--accent-text)] cursor-pointer">
                    ${icons.edit('w-3.5 h-3.5')}
                  </button>
                </div>
              </li>`;
                  })
                  .join('')
          }
        </ul>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
          <div class="px-5 py-4 border-b border-[var(--border-hairline)]">
            <h2 class="font-editorial text-lg font-semibold">সর্বাধিক পঠিত</h2>
          </div>
          <ul class="divide-y divide-[var(--border-hairline)]">
            ${
              topPosts.length === 0
                ? `<li class="px-5 py-6 text-xs text-[var(--text-muted)]">এখনো কোনো পাঠ রেকর্ড হয়নি।</li>`
                : topPosts
                    .map(
                      (post, index) => `
              <li class="px-5 py-3 flex items-center justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                  <span class="text-xs tabular-nums text-[var(--text-muted)] mt-0.5">${toBnDigits(index + 1)}.</span>
                  <p class="text-sm text-[var(--text-primary)] truncate">${escapeHtml(post.title)}</p>
                </div>
                <span class="text-xs tabular-nums text-[var(--text-secondary)] shrink-0">${formatViewCount(post.totalViews)}</span>
              </li>`,
                    )
                    .join('')
            }
          </ul>
        </div>

        <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
          <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 class="font-editorial text-lg font-semibold">সাম্প্রতিক মতামত</h2>
            <button type="button" data-admin-tab="messages" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সব বার্তা</button>
          </div>
          <ul class="divide-y divide-[var(--border-hairline)]">
            ${
              recentMessages.length === 0
                ? `<li class="px-5 py-6 text-xs text-[var(--text-muted)]">এখনো কোনো মতামত নেই। পাঠকের বার্তা এলে এখানে দেখা যাবে।</li>`
                : recentMessages
                    .map(
                      (message) => `
              <li class="px-5 py-3">
                <div class="flex items-center justify-between gap-2">
                  <p class="text-sm font-medium text-[var(--text-primary)] truncate">${escapeHtml(message.name)}</p>
                  <span class="text-[10px] ${message.isRead ? 'text-[var(--text-muted)]' : 'text-[var(--accent-text)] font-medium'}">${message.isRead ? 'পঠিত' : 'নতুন'}</span>
                </div>
                <p class="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">${escapeHtml(message.message)}</p>
                <a href="mailto:${escapeHtml(message.email)}" class="mt-1 inline-block text-[11px] font-medium text-[var(--accent-text)] hover:underline">উত্তর দিন</a>
              </li>`,
                    )
                    .join('')
            }
          </ul>
        </div>
      </div>
    </div>
  `;
}

function renderArticlesTab(): string {
  const db = getDb();
  const norm = normalizeBn(articleSearch);
  const trashedIds = new Set(getTrashedPostIds());
  const filtered = db.posts
    .filter((p) => {
      const trashed = trashedIds.has(p.id);
      // Trash is its own bucket; every other view hides it.
      if (articleFilter === 'trash') {
        if (!trashed) return false;
      } else if (trashed) {
        return false;
      }
      if (
        articleFilter !== 'all' &&
        articleFilter !== 'featured' &&
        articleFilter !== 'trash' &&
        p.status !== articleFilter
      ) {
        return false;
      }
      if (articleFilter === 'featured' && !p.isFeatured) return false;
      if (articlePillarFilter !== 'all' && p.pillarId !== articlePillarFilter) return false;
      if (!norm) return true;
      return normalizeBn(p.title).includes(norm) || normalizeBn(p.summary).includes(norm);
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] w-fit max-w-full overflow-x-auto no-scrollbar">
          ${(['all', 'published', 'draft', 'pending', 'scheduled', 'archived', 'trash', 'featured'] as const)
            .map((key) => {
              const labels = {
                all: 'সব',
                published: 'প্রকাশিত',
                draft: 'খসড়া',
                pending: 'পর্যালোচনাধীন',
                scheduled: 'নির্ধারিত',
                archived: 'আর্কাইভ',
                trash: 'ট্রাশ',
                featured: 'নির্বাচিত',
              };
              return `<button type="button" data-art-filter="${key}" class="px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                articleFilter === key
                  ? 'bg-[var(--bg-reading)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }">${labels[key]}</button>`;
            })
            .join('')}
        </div>
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-wrap min-w-0">
          <select id="admin-article-pillar" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm max-w-full">
            <option value="all">সব বিভাগ</option>
            ${[...db.pillars]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((p) => `<option value="${escapeHtml(p.id)}" ${articlePillarFilter === p.id ? 'selected' : ''}>${escapeHtml(p.nameBn)}</option>`)
              .join('')}
          </select>
          <input
            type="search"
            id="admin-article-search"
            value="${escapeHtml(articleSearch)}"
            placeholder="প্রবন্ধ খুঁজুন..."
            class="h-10 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm outline-none focus:border-[var(--accent)] w-full sm:w-56 lg:w-64 min-w-0"
          />
        </div>
      </div>

      ${
        pendingDeletePostId
          ? `
        <div class="p-4 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error-bg)] flex items-center justify-between gap-4 text-sm">
          <span>এই প্রবন্ধটি স্থায়ীভাবে মুছে ফেলতে চান?</span>
          <div class="flex gap-2">
            <button type="button" id="confirm-delete-post-yes" class="px-3.5 py-1.5 rounded-lg bg-[var(--status-error)] text-white text-xs font-medium cursor-pointer">হ্যাঁ, মুছুন</button>
            <button type="button" id="confirm-delete-post-no" class="px-3.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium cursor-pointer">বাতিল</button>
          </div>
        </div>`
          : ''
      }

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-[var(--bg-surface)]/70 text-xs text-[var(--text-muted)]">
            <tr>
              <th class="px-5 py-3 font-medium">শিরোনাম ও বিষয়</th>
              <th class="px-4 py-3 font-medium">অবস্থা</th>
              <th class="px-4 py-3 font-medium text-right">পাঠ</th>
              <th class="px-5 py-3 font-medium text-right">ব্যবস্থাপনা</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[var(--border-hairline)]">
            ${
              filtered.length > 0
                ? filtered
                    .map((p) => {
                      const pillar = getPillarById(p.pillarId);
                      const topic = getTopicById(p.topicId);
                      return `
                        <tr>
                          <td class="px-5 py-3.5 min-w-[260px]">
                            <div class="font-medium text-[var(--text-primary)] leading-snug">${escapeHtml(p.title)}</div>
                            <div class="text-xs text-[var(--text-muted)] mt-0.5">
                              ${escapeHtml(pillar?.nameBn || '')} · ${escapeHtml(topic?.nameBn || '')} · ${escapeHtml(formatDhakaDate(p.updatedAt))}
                            </div>
                          </td>
                          <td class="px-4 py-3.5 whitespace-nowrap">
                            <span class="text-xs font-medium ${POST_STATUS_STYLE[p.status]}">
                              ${trashedIds.has(p.id) ? 'ট্রাশে' : POST_STATUS_LABEL[p.status]}
                            </span>
                            ${p.isFeatured ? `<span class="text-xs text-[var(--accent-text)]"> · নির্বাচিত</span>` : ''}
                          </td>
                          <td class="px-4 py-3.5 text-right tabular-nums text-xs text-[var(--text-secondary)]">${toBnDigits(p.totalViews)}</td>
                          <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                            ${
                              trashedIds.has(p.id)
                                ? `<button type="button" data-restore-post="${escapeHtml(p.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">রিস্টোর</button>
                            <button type="button" data-del-post="${escapeHtml(p.id)}" class="text-xs text-[var(--status-error)] hover:underline cursor-pointer">স্থায়ীভাবে মুছুন</button>`
                                : p.status === 'archived'
                                  ? `<button type="button" data-restore-post="${escapeHtml(p.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">রিস্টোর</button>
                            <button type="button" data-trash-post="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--status-error)] cursor-pointer">ট্রাশে নিন</button>`
                                  : `<button type="button" data-toggle-pub="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${p.status === 'published' ? 'খসড়া করুন' : 'প্রকাশ করুন'}</button>
                            <button type="button" data-toggle-feat="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${p.isFeatured ? 'আন-ফিচার' : 'নির্বাচিত'}</button>
                            <button type="button" data-edit-post="${escapeHtml(p.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সম্পাদনা</button>
                            ${p.status === 'published' ? `<a href="/post/${escapeHtml(p.slug)}" data-link class="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">দেখুন</a>` : ''}
                            <button type="button" data-dup-post="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">কপি</button>
                            <button type="button" data-archive-post="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">আর্কাইভ</button>
                            <button type="button" data-trash-post="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--status-error)] cursor-pointer">ট্রাশে নিন</button>`
                            }
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
                : `<tr><td colspan="4" class="px-5 py-10 text-center text-sm text-[var(--text-muted)]">কোনো প্রবন্ধ পাওয়া যায়নি।</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderEditorTab(): string {
  const db = getDb();
  const existing: Post | undefined = editingPostId ? db.posts.find((p) => p.id === editingPostId) : undefined;
  const selectedPillarId = existing?.pillarId || db.pillars[0]?.id || '';
  const pillarTopics = db.topics.filter((t) => t.pillarId === selectedPillarId);

  return `
    <form id="admin-post-editor" class="p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-5">
      <div class="flex items-center justify-between pb-4 border-b border-[var(--border-hairline)]">
        <h2 class="font-editorial text-2xl font-semibold">${existing ? 'প্রবন্ধ সম্পাদনা' : 'নতুন প্রবন্ধ লিখুন'}</h2>
        <button type="button" data-admin-tab="articles" class="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">তালিকায় ফিরুন</button>
      </div>
      <!-- Live stats + editor modes -->
      <div class="flex flex-col gap-3 pb-4 border-b border-[var(--border-hairline)]">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
            <span id="ed-word-count">০ শব্দ</span>
            <span id="ed-char-count">০ অক্ষর</span>
            <span id="ed-reading-time">১ মিনিট পাঠ</span>
            <span id="ed-autosave" class="text-[var(--text-muted)]">স্বয়ংক্রিয় সংরক্ষণ সক্রিয়</span>
          </div>
          <div class="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] p-0.5">
            ${[
              { id: 'edit', label: 'সম্পাদনা' },
              { id: 'preview', label: 'লাইভ প্রিভিউ' },
              { id: 'seo', label: 'SEO প্রিভিউ' },
              { id: 'history', label: 'ভার্সন হিস্ট্রি' },
            ]
              .map(
                (mode) => `
              <button type="button" data-ed-mode="${mode.id}" class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                mode.id === 'edit'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
              }">${mode.label}</button>`,
              )
              .join('')}
          </div>
        </div>

        <div id="ed-panel-seo" class="hidden space-y-3">
          <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p class="text-[11px] text-[var(--text-muted)] mb-2">Google সার্চ ফলাফল</p>
            <p id="ed-seo-url" class="text-xs text-[#1a0dab] dark:text-[#8ab4f8] truncate">porishor.vercel.app/post/…</p>
            <p id="ed-seo-title" class="text-base text-[#1a0dab] dark:text-[#8ab4f8] mt-1 truncate">শিরোনাম এখানে দেখাবে</p>
            <p id="ed-seo-desc" class="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">সারসংক্ষেপ এখানে দেখাবে।</p>
          </div>
          <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p class="text-[11px] text-[var(--text-muted)] mb-2">সোশ্যাল শেয়ার কার্ড</p>
            <div class="rounded-lg border border-[var(--border-hairline)] overflow-hidden">
              <div class="h-28 bg-[var(--bg-surface)] flex items-center justify-center text-xs text-[var(--text-muted)]" id="ed-seo-image">প্রচ্ছদ ছবি</div>
              <div class="p-3">
                <p class="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">porishor.vercel.app</p>
                <p id="ed-seo-og-title" class="text-sm font-semibold text-[var(--text-primary)] mt-1 line-clamp-2">শিরোনাম</p>
                <p id="ed-seo-og-desc" class="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">সারসংক্ষেপ</p>
              </div>
            </div>
          </div>
        </div>

        <div id="ed-panel-history" class="hidden">
          <p class="text-xs text-[var(--text-muted)] mb-2">এই ব্রাউজারে সংরক্ষিত খসড়ার আগের অবস্থা (সর্বশেষ ৫টি)।</p>
          <ul id="ed-history-list" class="space-y-2 text-sm"></ul>
        </div>
      </div>

      <input type="hidden" id="ed-id" value="${escapeHtml(existing?.id || '')}" />

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="md:col-span-2">
          <label for="ed-title" class="block text-sm font-medium mb-1">শিরোনাম *</label>
          <input id="ed-title" type="text" required value="${escapeHtml(existing?.title || '')}" placeholder="প্রবন্ধের স্পষ্ট ও আকর্ষণীয় বাংলা শিরোনাম" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
        </div>

        <div>
          <label for="ed-slug" class="block text-sm font-medium mb-1">URL স্লাগ (ইংরেজি/ট্রান্সলিটারেটেড)</label>
          <input id="ed-slug" type="text" value="${escapeHtml(existing?.slug || '')}" placeholder="auto-generated-from-title" class="w-full h-10 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono outline-none focus:border-[var(--accent)]" />
        </div>

        <div>
          <label for="ed-author" class="block text-sm font-medium mb-1">লেখক</label>
          <input id="ed-author" type="text" list="ed-author-list" value="${escapeHtml(existing?.authorName || 'সম্পাদনা পর্ষদ')}" class="w-full h-10 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
          <datalist id="ed-author-list">
            ${[...new Set([...(db.authors || []).map((a) => a.name), ...db.posts.map((p) => p.authorName)])]
              .filter(Boolean)
              .map((name) => `<option value="${escapeHtml(name)}"></option>`)
              .join('')}
          </datalist>
        </div>

        <div>
          <label for="ed-pillar" class="block text-sm font-medium mb-1">স্তম্ভ *</label>
          <select id="ed-pillar" required class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]">
            ${db.pillars
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map(
                (p) => `<option value="${escapeHtml(p.id)}" ${p.id === selectedPillarId ? 'selected' : ''}>${toBnDigits(p.sortOrder)}. ${escapeHtml(p.nameBn)}</option>`,
              )
              .join('')}
          </select>
        </div>

        <div>
          <label for="ed-topic" class="block text-sm font-medium mb-1">বিষয় *</label>
          <select id="ed-topic" required class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]">
            ${pillarTopics
              .map(
                (t) => `<option value="${escapeHtml(t.id)}" ${t.id === existing?.topicId ? 'selected' : ''}>${escapeHtml(t.nameBn)}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      <div>
        <label for="ed-summary" class="block text-sm font-medium mb-1">সারসংক্ষেপ *</label>
        <textarea id="ed-summary" rows="2" required placeholder="২–৩ বাক্যে প্রবন্ধের মূল বক্তব্য..." class="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]">${escapeHtml(existing?.summary || '')}</textarea>
      </div>

      <div>
        <label for="ed-tags" class="block text-sm font-medium mb-1">ট্যাগ (কমা দিয়ে আলাদা করুন)</label>
        <input id="ed-tags" type="text" value="${escapeHtml((existing?.tags || []).join(', '))}" placeholder="যেমন: পাঠাভ্যাস, নোট নেওয়া, স্মৃতি" class="w-full h-10 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
      </div>

      <!-- Cover Image & Alt Text -->
      <div class="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-sm font-medium">প্রচ্ছদ ছবি (ঐচ্ছিক; না থাকলে টাইপোগ্রাফিক কার্ড দেখাবে)</span>
          <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium cursor-pointer hover:bg-[var(--bg-surface)]">
            ${icons.upload('w-3.5 h-3.5')}
            <span>নতুন ছবি আপলোড</span>
            <input type="file" id="ed-cover-file" accept="image/jpeg,image/png,image/webp" class="hidden" />
          </label>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select id="ed-cover-pick" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm">
            <option value="">— মিডিয়া লাইব্রেরি থেকে বাছুন —</option>
            ${db.media
              .map(
                (m) => `<option value="${escapeHtml(m.dataUrl)}" data-alt="${escapeHtml(m.altText)}" ${m.dataUrl === existing?.coverImageUrl ? 'selected' : ''}>${escapeHtml(m.altText.slice(0, 48))}</option>`,
              )
              .join('')}
          </select>
          <input id="ed-cover-alt" type="text" value="${escapeHtml(existing?.coverAlt || '')}" placeholder="ছবির অল্ট টেক্সট (প্রবেশগম্যতার জন্য জরুরি)" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
        </div>
        <input id="ed-cover-url" type="hidden" value="${escapeHtml(existing?.coverImageUrl || '')}" />
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input id="ed-cover-caption" type="text" value="${escapeHtml(existing?.coverCaption || '')}" placeholder="ছবির ক্যাপশন (ঐচ্ছিক)" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
          <input id="ed-cover-credit" type="text" value="${escapeHtml(existing?.coverCredit || '')}" placeholder="ছবির সূত্র / ফটো ক্রেডিট (ঐচ্ছিক)" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
        </div>
        <div>
          <label for="ed-cover-layout" class="block text-xs text-[var(--text-muted)] mb-1">প্রচ্ছদ ছবির অবস্থান</label>
          <select id="ed-cover-layout" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm">
            <option value="full" ${existing?.coverLayout !== 'column' ? 'selected' : ''}>পূর্ণ প্রস্থ (Full Grid Width)</option>
            <option value="column" ${existing?.coverLayout === 'column' ? 'selected' : ''}>মূল কলাম প্রস্থ (Article Column Width)</option>
          </select>
        </div>
        <div id="ed-cover-thumb" class="hidden">
          <img id="ed-cover-thumb-img" src="" alt="" class="h-28 w-full max-w-sm rounded-lg border border-[var(--border-hairline)] object-cover" />
        </div>
      </div>


      <section class="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 space-y-3">
        <h3 class="text-sm font-semibold">পডকাস্ট অডিও (ঐচ্ছিক)</h3>
        <p class="text-xs text-[var(--text-muted)]">MP3 / M4A / AAC / OGG / WAV / WebM · সর্বোচ্চ ২০০ MB</p>
        <label class="inline-flex px-4 py-2 rounded-lg border text-sm cursor-pointer">অডিও ফাইল আপলোড<input type="file" id="ed-audio-file" accept="audio/*" class="hidden" /></label>
        <div id="ed-audio-progress-wrap" class="hidden">
          <div class="h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
            <div id="ed-audio-progress-bar" class="h-full bg-[var(--accent)] transition-[width] duration-150" style="width:0%"></div>
          </div>
          <p id="ed-audio-progress-text" class="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">০%</p>
        </div>
        <p id="ed-audio-status" class="text-xs text-[var(--text-muted)]">${existing?.audioUrl ? 'অডিও যুক্ত আছে।' : 'এখনো অডিও আপলোড করা হয়নি।'}</p>
        <audio id="ed-audio-preview" controls preload="metadata" class="${existing?.audioUrl ? '' : 'hidden'} w-full h-11 rounded-lg" src="${escapeHtml(existing?.audioUrl || '')}"></audio>
        <input id="ed-audio-url" type="hidden" value="${escapeHtml(existing?.audioUrl || '')}" />
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input id="ed-audio-title" value="${escapeHtml(existing?.audioTitle || existing?.title || '')}" placeholder="অডিওর শিরোনাম" class="h-10 px-3 rounded-lg border bg-[var(--bg-reading)] text-sm" />
          <input id="ed-audio-duration" type="number" min="0" value="${existing?.audioDurationSeconds || ''}" placeholder="সময় (সেকেন্ড)" class="h-10 px-3 rounded-lg border bg-[var(--bg-reading)] text-sm" />
        </div>
        <textarea id="ed-audio-description" rows="2" placeholder="পডকাস্ট পর্বের বিবরণ">${escapeHtml(existing?.audioDescription || existing?.summary || '')}</textarea>
      </section>
      <!-- Body Editor with Formatting Toolbar + Sanitized Preview -->
      <div>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label for="ed-body" class="text-sm font-medium">প্রবন্ধের মূল লেখা (নিরাপদ HTML স্যানিটাইজড)</label>
          <div class="flex items-center gap-1">
            <button type="button" data-fmt="h1" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">H1</button>
            <button type="button" data-fmt="h2" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">H2</button>
            <button type="button" data-fmt="h3" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">H3</button>
            <button type="button" data-fmt="h4" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">H4</button>
            <button type="button" data-fmt="p" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">অনুচ্ছেদ</button>
            <button type="button" data-fmt="strong" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-bold hover:bg-[var(--bg-surface)] cursor-pointer">B</button>
            <button type="button" data-fmt="em" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs italic hover:bg-[var(--bg-surface)] cursor-pointer">I</button>
            <button type="button" data-fmt="u" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs underline hover:bg-[var(--bg-surface)] cursor-pointer">U</button>
            <button type="button" data-fmt="del" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs line-through hover:bg-[var(--bg-surface)] cursor-pointer">S</button>
            <button type="button" data-fmt="ul" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">• তালিকা</button>
            <button type="button" data-fmt="ol" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">১. তালিকা</button>
            <button type="button" data-fmt="quote" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">উদ্ধৃতি</button>
            <button type="button" data-fmt="callout" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">কলআউট</button>
            <button type="button" data-fmt="link" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">লিংক</button>
            <button type="button" data-fmt="table" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">টেবিল</button>
            <button type="button" data-fmt="highlight" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">হাইলাইট</button>
            <button type="button" data-fmt="br" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">লাইনব্রেক</button>
            <button type="button" data-fmt="emoji" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">ইমোজি</button>
            <button type="button" data-fmt="footnote" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">টীকা</button>
            <button type="button" id="ed-clean-html" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer">পরিষ্কার</button>
          </div>
        </div>
        <div id="ed-emoji-palette" class="hidden flex-wrap items-center gap-1 mt-2 p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
          ${['😀','😊','🙂','😍','🤔','😮','😢','👏','🙏','👍','🌿','🌱','🌊','🌅','📚','✍️','🖋️','📝','🔖','⭐','❤️','🔥','💡','🎧'].map((emoji) => `<button type="button" data-emoji="${emoji}" class="h-8 w-8 rounded-md text-base hover:bg-[var(--bg-surface)] cursor-pointer">${emoji}</button>`).join('')}
        </div>
        <textarea id="ed-body" rows="12" required class="w-full p-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono leading-relaxed outline-none focus:border-[var(--accent)]">${escapeHtml(existing?.bodyHtml || '<p>আপনার প্রবন্ধ এখানে লিখুন...</p>')}</textarea>
        <div class="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
          <div class="flex items-center justify-between gap-2 px-4 py-2 border-b border-[var(--border-hairline)]">
            <span class="text-xs font-semibold text-[var(--text-secondary)]">লাইভ প্রিভিউ</span>
            <span class="text-[10.5px] text-[var(--text-muted)]">টাইপ করলেই এখানে দেখা যাবে</span>
          </div>
          <div id="ed-live-preview" class="p-5 article-prose" lang="bn" aria-live="polite">
            <p class="text-sm text-[var(--text-muted)]">লেখা শুরু করুন — প্রিভিউ এখানে দেখা যাবে।</p>
          </div>
        </div>
        <div id="ed-preview-box" class="hidden mt-3 p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] article-prose" lang="bn"></div>
        <div id="ed-checklist" class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]"></div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-hairline)] items-center">
        <div>
          <label for="ed-status" class="block text-xs text-[var(--text-muted)] mb-1">প্রকাশ অবস্থা</label>
          <select id="ed-status" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">
            <option value="published" ${!existing || existing.status === 'published' ? 'selected' : ''}>প্রকাশিত</option>
            <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>খসড়া</option>
            <option value="pending" ${existing?.status === 'pending' ? 'selected' : ''}>পর্যালোচনাধীন</option>
            <option value="scheduled" ${existing?.status === 'scheduled' ? 'selected' : ''}>নির্ধারিত</option>
          </select>
        </div>

        <label class="inline-flex items-center gap-2 text-sm cursor-pointer pt-4">
          <input id="ed-featured" type="checkbox" ${existing?.isFeatured ? 'checked' : ''} class="w-4 h-4 accent-[var(--accent)]" />
          <span>হোমপেজে নির্বাচিত হিসেবে দেখান</span>
        </label>

        <div>
          <label for="ed-featured-order" class="block text-xs text-[var(--text-muted)] mb-1">নির্বাচিত ক্রম</label>
          <input id="ed-featured-order" type="number" min="1" max="10" value="${existing?.featuredOrder ?? 1}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm tabular-nums" />
        </div>
      </div>

      <div id="ed-schedule-row" class="${existing?.status === 'scheduled' ? '' : 'hidden'} pt-3">
        <label for="ed-scheduled-at" class="block text-xs text-[var(--text-muted)] mb-1">প্রকাশের নির্ধারিত সময় (ঢাকা)</label>
        <input id="ed-scheduled-at" type="datetime-local" value="${existing?.scheduledAt ? toDhakaInputValue(existing.scheduledAt) : ''}" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
        <p class="text-[11px] text-[var(--text-muted)] mt-1">এই সময় পার হলে প্রবন্ধটি নিজে থেকেই প্রকাশিত হিসেবে দেখা যাবে।</p>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[var(--border-hairline)]">
        <button type="button" data-admin-tab="articles" class="px-5 py-2.5 rounded-lg border border-[var(--border-strong)] text-sm font-medium hover:bg-[var(--bg-surface)] cursor-pointer">বাতিল</button>
        <button type="submit" class="px-6 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 cursor-pointer">
          ${existing ? 'পরিবর্তন সংরক্ষণ করুন' : 'প্রবন্ধ সংরক্ষণ করুন'}
        </button>
      </div>
    </form>
  `;
}

function renderTaxonomyTab(): string {
  const db = getDb();
  const showPillars = taxonomyPreset === 'pillars';
  const pillars = [...db.pillars].sort((a, b) => a.sortOrder - b.sortOrder);
  const norm = normalizeBn(taxonomySearch);
  const filteredTopics = db.topics.filter((t) => {
    if (taxonomyPillarFilter && t.pillarId !== taxonomyPillarFilter) return false;
    if (!norm) return true;
    return normalizeBn(t.nameBn).includes(norm) || normalizeBn(t.nameEn).includes(norm);
  });

  const switcher = `
    <div class="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] w-fit">
      ${(['pillars', 'topics'] as const)
        .map(
          (key) =>
            `<button type="button" data-tax-preset="${key}" class="px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              taxonomyPreset === key
                ? 'bg-[var(--bg-reading)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }">${key === 'pillars' ? `ক্যাটাগরি (${toBnDigits(db.pillars.length)})` : `ট্যাগ (${toBnDigits(db.topics.length)})`}</button>`,
        )
        .join('')}
    </div>`;

  const pillarSection = `
      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)]">
          <h2 class="font-editorial text-xl font-semibold">ক্যাটাগরি ব্যবস্থাপনা (${toBnDigits(db.pillars.length)}টি)</h2>
          <p class="text-xs text-[var(--text-muted)] mt-1">নাম, ক্রম ও সক্রিয় অবস্থা বদলাতে পারবেন। প্রবন্ধ থাকা ক্যাটাগরি মুছতে দেওয়া হবে না।</p>
        </div>
        <form id="add-pillar-form" class="p-4 bg-[var(--bg-surface)]/45 border-b border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input id="new-pillar-bn" type="text" required placeholder="নতুন ক্যাটাগরির বাংলা নাম" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <input id="new-pillar-en" type="text" required placeholder="English Name" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <input id="new-pillar-desc" type="text" placeholder="সংক্ষিপ্ত বর্ণনা" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <button type="submit" class="h-9 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium cursor-pointer">ক্যাটাগরি যোগ করুন</button>
        </form>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${pillars
            .map(
              (p) => `
            <div class="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input type="text" data-pillar-bn="${escapeHtml(p.id)}" value="${escapeHtml(p.nameBn)}" class="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm" />
                <input type="text" data-pillar-en="${escapeHtml(p.id)}" value="${escapeHtml(p.nameEn)}" class="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)]" />
              </div>
              <div class="flex items-center gap-3 shrink-0 text-xs">
                <span class="tabular-nums text-[var(--text-muted)]">${toBnDigits(getPostCountByPillar(p.id))} লেখা</span>
                <label class="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" data-pillar-active="${escapeHtml(p.id)}" ${p.isActive ? 'checked' : ''} class="accent-[var(--accent)]" />
                  <span>সক্রিয়</span>
                </label>
                <button type="button" data-save-pillar="${escapeHtml(p.id)}" class="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-strong)] font-medium hover:bg-[var(--accent-soft)] cursor-pointer">সংরক্ষণ</button>
                <button type="button" data-del-pillar="${escapeHtml(p.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
              </div>
            </div>`,
            )
            .join('')}
        </div>
      </div>`;

  const topicSection = `
      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 class="font-editorial text-xl font-semibold">ট্যাগ ব্যবস্থাপনা (মোট ${toBnDigits(db.topics.length)}টি)</h2>
          <div class="flex flex-wrap gap-2">
            <select id="tax-pillar-filter" class="h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs">
              <option value="">সকল ক্যাটাগরি</option>
              ${pillars.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === taxonomyPillarFilter ? 'selected' : ''}>${toBnDigits(p.sortOrder)}. ${escapeHtml(p.nameBn)}</option>`).join('')}
            </select>
            <input type="search" id="tax-topic-search" value="${escapeHtml(taxonomySearch)}" placeholder="ট্যাগ খুঁজুন..." class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs" />
          </div>
        </div>

        <form id="add-topic-form" class="p-4 bg-[var(--bg-surface)]/45 border-b border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select id="new-topic-pillar" required class="h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs">
            ${pillars.map((p) => `<option value="${escapeHtml(p.id)}">${toBnDigits(p.sortOrder)}. ${escapeHtml(p.nameBn)}</option>`).join('')}
          </select>
          <input id="new-topic-bn" type="text" required placeholder="নতুন ট্যাগের বাংলা নাম" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <input id="new-topic-en" type="text" required placeholder="English Name" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <button type="submit" class="h-9 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium cursor-pointer">ট্যাগ যোগ করুন</button>
        </form>

        <div class="max-h-[520px] overflow-y-auto divide-y divide-[var(--border-hairline)]">
          ${
            filteredTopics.length
              ? filteredTopics
                  .map((t) => {
                    const pillar = getPillarById(t.pillarId);
                    return `
                <div class="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div class="min-w-0 flex-1">
                    <input type="text" data-topic-bn="${escapeHtml(t.id)}" value="${escapeHtml(t.nameBn)}" class="w-full sm:w-64 h-8 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
                    <span class="ml-2 text-[var(--text-muted)]">${escapeHtml(pillar?.nameBn || '')} · ${toBnDigits(getPostCountByTopic(t.id))} লেখা</span>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <label class="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" data-topic-active="${escapeHtml(t.id)}" ${t.isActive ? 'checked' : ''} class="accent-[var(--accent)]" />
                      <span>সক্রিয়</span>
                    </label>
                    <button type="button" data-save-topic="${escapeHtml(t.id)}" class="px-2.5 py-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-surface)] cursor-pointer">সংরক্ষণ</button>
                    <button type="button" data-del-topic="${escapeHtml(t.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
                  </div>
                </div>
              `;
                  })
                  .join('')
              : '<p class="p-8 text-center text-sm text-[var(--text-muted)]">এই ফিল্টারে কোনো ট্যাগ নেই।</p>'
          }
        </div>
      </div>`;

  return `
    <div class="space-y-6">
      ${switcher}
      ${showPillars ? pillarSection : topicSection}
    </div>
  `;
}

function renderMediaTab(): string {
  const { media } = getDb();
  return `
    <div class="space-y-6">
      <form id="media-upload-form" class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-3">
        <h2 class="font-editorial text-xl font-semibold">নতুন ছবি আপলোড (EXIF স্বয়ংক্রিয়ভাবে মুছে WebP করা হবে)</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input type="file" id="media-file-input" required accept="image/jpeg,image/png,image/webp" class="text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[var(--border-strong)] file:bg-[var(--bg-surface)] file:text-xs file:font-medium cursor-pointer" />
          <input type="text" id="media-alt-input" required placeholder="ছবির বর্ণনামূলক অল্ট টেক্সট *" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          <button type="submit" class="h-10 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium cursor-pointer">আপলোড ও সংরক্ষণ</button>
        </div>
        <p class="text-xs text-[var(--text-muted)]">সমর্থিত ফরম্যাট: JPEG, PNG, WebP (সর্বোচ্চ ৫ মেগাবাইট)। প্রবেশগম্যতার জন্য অল্ট টেক্সট বাধ্যতামূলক।</p>
      </form>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        ${media
          .map(
            (m) => `
          <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden flex flex-col">
            <div class="aspect-[4/3] bg-[var(--bg-surface)] overflow-hidden">
              <img src="${escapeHtml(m.dataUrl)}" alt="${escapeHtml(m.altText)}" class="w-full h-full object-cover" />
            </div>
            <div class="p-3.5 space-y-2 flex-1 flex flex-col">
              <input type="text" data-media-alt="${escapeHtml(m.id)}" value="${escapeHtml(m.altText)}" class="w-full h-8 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs" />
              <div class="text-[11px] tabular-nums text-[var(--text-muted)]">
                ${toBnDigits(m.width)}×${toBnDigits(m.height)} · ${toBnDigits(Math.round(m.sizeBytes / 1024))} KB
              </div>
              <div class="mt-auto pt-2 flex flex-wrap items-center gap-3 text-xs">
                <button type="button" data-save-media="${escapeHtml(m.id)}" class="text-[var(--accent-text)] font-medium hover:underline cursor-pointer">অল্ট সংরক্ষণ</button>
                <button type="button" data-copy-media="${escapeHtml(m.id)}" class="text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer">URL কপি</button>
                <button type="button" data-del-media="${escapeHtml(m.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
              </div>
            </div>
          </div>`,
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderAuthorsTab(): string {
  const db = getDb();
  const authors = [...db.authors].sort((a, b) => a.name.localeCompare(b.name, 'bn'));
  const postCount = new Map<string, number>();
  db.posts.forEach((post) => postCount.set(post.authorName, (postCount.get(post.authorName) || 0) + 1));
  const roleLabels: Record<Author['role'], string> = {
    admin: 'অ্যাডমিন',
    editor: 'সম্পাদক',
    writer: 'লেখক',
  };
  const editing = editingAuthorId ? authors.find((author) => author.id === editingAuthorId) : undefined;

  return `
    <div class="space-y-6">
      <form id="author-form" class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-editorial text-xl font-semibold">${editing ? 'লেখক প্রোফাইল সম্পাদনা' : 'নতুন লেখক যোগ করুন'}</h2>
          ${editing ? `<button type="button" id="author-cancel" class="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">বাতিল</button>` : ''}
        </div>
        <input type="hidden" id="author-id" value="${escapeHtml(editing?.id || '')}" />
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label for="author-name" class="block text-xs text-[var(--text-muted)] mb-1">নাম *</label>
            <input id="author-name" required type="text" value="${escapeHtml(editing?.name || '')}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label for="author-role" class="block text-xs text-[var(--text-muted)] mb-1">ভূমিকা</label>
            <select id="author-role" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">
              ${AUTHOR_ROLES
                .map((role) => `<option value="${role}" ${(editing?.role || 'writer') === role ? 'selected' : ''}>${roleLabels[role]}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label for="author-photo" class="block text-xs text-[var(--text-muted)] mb-1">ছবির URL</label>
            <input id="author-photo" type="url" value="${escapeHtml(editing?.photoUrl || '')}" placeholder="https://…" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
        </div>
        <div>
          <label for="author-bio" class="block text-xs text-[var(--text-muted)] mb-1">সংক্ষিপ্ত পরিচয়</label>
          <textarea id="author-bio" rows="2" class="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">${escapeHtml(editing?.bio || '')}</textarea>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input id="author-twitter" type="text" value="${escapeHtml(editing?.twitter || '')}" placeholder="X / Twitter হ্যান্ডেল" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          <input id="author-facebook" type="text" value="${escapeHtml(editing?.facebook || '')}" placeholder="ফেসবুক প্রোফাইল" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          <input id="author-website" type="text" value="${escapeHtml(editing?.website || '')}" placeholder="ওয়েবসাইট" class="h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input id="author-active" type="checkbox" ${editing?.isActive === false ? '' : 'checked'} class="w-4 h-4 accent-[var(--accent)]" />
            <span>সক্রিয় লেখক</span>
          </label>
          <button type="submit" class="h-10 px-5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium cursor-pointer">${editing ? 'পরিবর্তন সংরক্ষণ' : 'লেখক যোগ করুন'}</button>
        </div>
      </form>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <h2 class="font-editorial text-xl font-semibold">লেখক ও ব্যবহারকারী (${toBnDigits(authors.length)})</h2>
          <span class="text-xs text-[var(--text-muted)]">Admin · Editor · Writer</span>
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${authors.length > 0
            ? authors.map((author) => `
              <div class="p-4 flex flex-wrap items-center gap-3">
                ${author.photoUrl
                  ? `<img src="${escapeHtml(author.photoUrl)}" alt="${escapeHtml(author.name)}" class="w-11 h-11 rounded-full object-cover" />`
                  : `<span class="w-11 h-11 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center text-sm font-semibold">${escapeHtml(author.name.slice(0, 1))}</span>`}
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-semibold text-[var(--text-primary)]">
                    ${escapeHtml(author.name)}
                    <span class="ml-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-secondary)]">${roleLabels[author.role]}</span>
                    ${author.isActive ? '' : '<span class="ml-1 text-[11px] text-[var(--status-warn)]">নিষ্ক্রিয়</span>'}
                  </p>
                  <p class="text-xs text-[var(--text-muted)] truncate">${escapeHtml(author.bio || 'পরিচিতি যোগ করা হয়নি')} · ${toBnDigits(postCount.get(author.name) || 0)}টি প্রবন্ধ</p>
                </div>
                <div class="flex items-center gap-3 text-xs">
                  <button type="button" data-edit-author="${escapeHtml(author.id)}" class="text-[var(--accent-text)] font-medium hover:underline cursor-pointer">সম্পাদনা</button>
                  <button type="button" data-del-author="${escapeHtml(author.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
                </div>
              </div>`).join('')
            : `<p class="p-8 text-center text-sm text-[var(--text-muted)]">এখনো কোনো লেখক যোগ করা হয়নি।</p>`}
        </div>
      </div>
    </div>
  `;
}

function renderCommentsTab(): string {
  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-editorial text-xl font-semibold">মন্তব্য ব্যবস্থাপনা</h2>
          <p class="text-xs text-[var(--text-muted)] mt-1">পাঠকের মন্তব্য অনুমোদন করুন, স্প্যাম হিসেবে চিহ্নিত করুন বা মুছে ফেলুন।</p>
        </div>
        <button type="button" id="admin-comments-refresh" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">রিফ্রেশ</button>
      </div>
      <div id="admin-comments-list" class="space-y-3">
        <p class="text-sm text-[var(--text-muted)]">লোড হচ্ছে…</p>
      </div>
    </div>
  `;
}

function renderMessagesTab(): string {
  const { messages, newsletterSubscribers = [] } = getDb();
  return `
    <div class="space-y-6">
      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)]">
          <h2 class="font-editorial text-xl font-semibold">পাঠকদের বার্তা (${toBnDigits(messages.length)})</h2>
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${
            messages.length > 0
              ? messages
                  .map((m) => `
                    <div class="p-5 ${m.isRead ? '' : 'bg-[var(--accent-soft)]/50'}">
                      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                        <div>
                          <span class="font-semibold text-sm text-[var(--text-primary)]">${escapeHtml(m.name)}</span>
                          <span class="text-xs text-[var(--text-muted)]"> · ${escapeHtml(m.email)} · ${escapeHtml(m.subject)}</span>
                          ${m.isRead ? '' : `<span class="text-xs font-medium text-[var(--accent-text)]"> · নতুন</span>`}
                        </div>
                        <span class="text-xs tabular-nums text-[var(--text-muted)]">${escapeHtml(formatDhakaDate(m.createdAt, true))}</span>
                      </div>
                      <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-3">${escapeHtml(m.message)}</p>
                      <div class="flex items-center gap-4 text-xs">
                        <button type="button" data-msg-read="${escapeHtml(m.id)}" data-read-next="${m.isRead ? '0' : '1'}" class="text-[var(--accent-text)] font-medium hover:underline cursor-pointer">
                          ${m.isRead ? 'অপঠিত হিসেবে চিহ্নিত করুন' : 'পঠিত হিসেবে চিহ্নিত করুন'}
                        </button>
                        <button type="button" data-msg-del="${escapeHtml(m.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
                      </div>
                    </div>`)
                  .join('')
              : `<p class="p-10 text-center text-sm text-[var(--text-muted)]">এখনো কোনো বার্তা আসেনি।</p>`
          }
        </div>
      </section>

      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-editorial text-xl font-semibold">সাপ্তাহিক জ্ঞানপত্রের সাবস্ক্রাইবার (${toBnDigits(newsletterSubscribers.length)})</h2>
            <p class="text-xs text-[var(--text-muted)] mt-1">এই তালিকা শুধু active Admin দেখতে পারবেন।</p>
          </div>
          <span class="text-xs text-[var(--text-muted)]">Newsletter</span>
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${
            newsletterSubscribers.length
              ? newsletterSubscribers.map((subscriber) => `
                <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p class="text-sm font-medium text-[var(--text-primary)]">${escapeHtml(subscriber.email)}</p>
                    <p class="text-xs text-[var(--text-muted)] mt-0.5">${subscriber.source === 'footer' ? 'ফুটার ফর্ম' : 'মূলপাতার ফর্ম'} · ${escapeHtml(formatDhakaDate(subscriber.subscribedAt, true))}</p>
                  </div>
                  <span class="text-xs ${subscriber.isActive ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'}">${subscriber.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</span>
                </div>`).join('')
              : `<p class="p-8 text-center text-sm text-[var(--text-muted)]">এখনো কোনো সাবস্ক্রাইবার নেই।</p>`
          }
        </div>
      </section>
    </div>
  `;
}

let siteNavDraft: NavLink[] | null = null;
let siteFooterDraft: NavLink[] | null = null;
let siteSocialDraft: SocialLink[] | null = null;
let siteColumnDraft: FooterColumn[] | null = null;
let siteSectionDraft: HomeSectionConfig[] | null = null;
/** Pending image data URLs from the file pickers; `''` means "remove the image". */
let siteLogoDraft: string | null = null;
let siteHeroImageDraft: string | null = null;
let siteFooterLogoDraft: string | null = null;
let siteOgImageDraft: string | null = null;

function renderLinkRows(draft: NavLink[], kind: 'nav' | 'footer'): string {
  if (draft.length === 0) {
    return `<p class="text-xs text-[var(--text-muted)] py-2">কোনো লিংক নেই — "লিংক যোগ করুন" চাপুন।</p>`;
  }
  return draft
    .map(
      (link, index) => `
      <div data-link-row class="flex flex-col sm:flex-row gap-2 sm:items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
        <input data-field="label" type="text" value="${escapeHtml(link.label)}" placeholder="লেবেল" aria-label="লেবেল" class="h-9 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
        <input data-field="href" type="text" value="${escapeHtml(link.href)}" placeholder="/path" aria-label="লিংক" class="h-9 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm font-mono text-xs" />
        ${
          kind === 'nav'
            ? `<label class="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] whitespace-nowrap"><input type="checkbox" data-field="hideOnTablet" ${link.hideOnTablet ? 'checked' : ''} class="h-3.5 w-3.5" />ছোট স্ক্রিনে লুকান</label>`
            : ''
        }
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-link-move="-1" data-index="${index}" aria-label="উপরে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↑</button>
          <button type="button" data-link-move="1" data-index="${index}" aria-label="নিচে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↓</button>
          <button type="button" data-link-remove data-index="${index}" aria-label="মুছুন" class="h-8 w-8 rounded-md border border-[var(--border-status-error,#dc2626)]/40 text-xs text-[var(--status-error)] hover:bg-[var(--status-error-bg)] cursor-pointer">✕</button>
        </div>
      </div>`,
    )
    .join('');
}

function renderNavRows(list: NavLink[]): string {
  if (list.length === 0) {
    return `<p class="text-xs text-[var(--text-muted)] py-2">কোনো লিংক নেই — "লিংক যোগ করুন" চাপুন।</p>`;
  }
  return list
    .map((link, index) => {
      const children = (link.children || [])
        .map(
          (child, childIndex) => `
        <div data-nav-child class="flex flex-col sm:flex-row gap-2 sm:items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2">
          <span class="text-[11px] text-[var(--text-muted)] shrink-0 pl-1" aria-hidden="true">↳</span>
          <input data-field="child-label" type="text" value="${escapeHtml(child.label)}" placeholder="সাবমেনু লেবেল" aria-label="সাবমেনু লেবেল" class="h-8 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
          <input data-field="child-href" type="text" value="${escapeHtml(child.href)}" placeholder="/path" aria-label="সাবমেনু লিংক" class="h-8 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-mono" />
          <label class="inline-flex items-center gap-1.5 text-[11px] whitespace-nowrap"><input type="checkbox" data-field="child-newtab" ${child.openInNewTab ? 'checked' : ''} class="h-3.5 w-3.5" />নতুন ট্যাব</label>
          <button type="button" data-child-remove data-index="${index}" data-child-index="${childIndex}" aria-label="সাবমেনু লিংক মুছুন" class="h-8 w-8 shrink-0 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">✕</button>
        </div>`,
        )
        .join('');
      return `
      <div data-nav-row class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 space-y-2">
        <div class="flex flex-col sm:flex-row gap-2 sm:items-center">
          <input data-field="label" type="text" value="${escapeHtml(link.label)}" placeholder="লেবেল" aria-label="লেবেল" class="h-9 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
          <input data-field="href" type="text" value="${escapeHtml(link.href)}" placeholder="/path" aria-label="লিংক" class="h-9 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-mono" />
          <label class="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] whitespace-nowrap"><input type="checkbox" data-field="openInNewTab" ${link.openInNewTab ? 'checked' : ''} class="h-3.5 w-3.5" />নতুন ট্যাব</label>
          <label class="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] whitespace-nowrap"><input type="checkbox" data-field="hideOnTablet" ${link.hideOnTablet ? 'checked' : ''} class="h-3.5 w-3.5" />ছোট স্ক্রিনে লুকান</label>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" data-nav-child-add data-index="${index}" title="সাবমেনু লিংক যোগ করুন" aria-label="সাবমেনু লিংক যোগ করুন" class="h-8 px-2 rounded-md border border-[var(--border-strong)] text-[11px] hover:bg-[var(--bg-surface)] cursor-pointer">+ সাবমেনু</button>
            <button type="button" data-nav-move="-1" data-index="${index}" aria-label="উপরে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↑</button>
            <button type="button" data-nav-move="1" data-index="${index}" aria-label="নিচে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↓</button>
            <button type="button" data-nav-remove data-index="${index}" aria-label="মুছুন" class="h-8 w-8 rounded-md border border-[var(--status-error,#dc2626)]/40 text-xs text-[var(--status-error)] hover:bg-[var(--status-error-bg)] cursor-pointer">✕</button>
          </div>
        </div>
        ${children ? `<div class="space-y-1.5 pl-3">${children}</div>` : ''}
      </div>`;
    })
    .join('');
}

function renderSocialRows(list: SocialLink[]): string {
  if (list.length === 0) {
    return `<p class="text-xs text-[var(--text-muted)] py-2">কোনো সোশ্যাল লিংক নেই — "সোশ্যাল লিংক যোগ করুন" চাপুন।</p>`;
  }
  const platforms = Object.keys(SOCIAL_LABELS) as SocialPlatform[];
  return list
    .map(
      (item, index) => `
      <div data-social-row class="flex flex-col sm:flex-row gap-2 sm:items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2">
        <select data-field="platform" aria-label="প্ল্যাটফর্ম" class="h-9 px-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm">
          ${platforms.map((p) => `<option value="${p}" ${item.platform === p ? 'selected' : ''}>${escapeHtml(SOCIAL_LABELS[p])}</option>`).join('')}
        </select>
        <input data-field="url" type="text" value="${escapeHtml(item.url)}" placeholder="https://…" aria-label="লিংক" class="h-9 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-mono" />
        <label class="inline-flex items-center gap-1.5 text-[11px] whitespace-nowrap"><input type="checkbox" data-field="enabled" ${item.enabled ? 'checked' : ''} class="h-3.5 w-3.5" />দেখাবে</label>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-social-move="-1" data-index="${index}" aria-label="উপরে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↑</button>
          <button type="button" data-social-move="1" data-index="${index}" aria-label="নিচে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↓</button>
          <button type="button" data-social-remove data-index="${index}" aria-label="মুছুন" class="h-8 w-8 rounded-md border border-[var(--status-error,#dc2626)]/40 text-xs text-[var(--status-error)] hover:bg-[var(--status-error-bg)] cursor-pointer">✕</button>
        </div>
      </div>`,
    )
    .join('');
}

function renderColumnRows(columns: FooterColumn[]): string {
  if (columns.length === 0) {
    return `<p class="text-xs text-[var(--text-muted)] py-2">কোনো কলাম নেই — "কলাম যোগ করুন" চাপুন।</p>`;
  }
  return columns
    .map(
      (col, index) => `
      <div data-col-row class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
        <div class="flex items-center gap-2">
          <input data-field="col-title" type="text" value="${escapeHtml(col.title)}" placeholder="কলামের শিরোনাম (যেমন: বিভাগ)" aria-label="কলামের শিরোনাম" class="h-9 flex-1 min-w-0 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm font-semibold" />
          <button type="button" data-col-link-add data-index="${index}" class="h-8 px-2 rounded-md border border-[var(--border-strong)] text-[11px] hover:bg-[var(--bg-surface)] cursor-pointer">+ লিংক</button>
          <button type="button" data-col-move="-1" data-index="${index}" aria-label="উপরে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↑</button>
          <button type="button" data-col-move="1" data-index="${index}" aria-label="নিচে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↓</button>
          <button type="button" data-col-remove data-index="${index}" aria-label="কলাম মুছুন" class="h-8 w-8 rounded-md border border-[var(--status-error,#dc2626)]/40 text-xs text-[var(--status-error)] hover:bg-[var(--status-error-bg)] cursor-pointer">✕</button>
        </div>
        <div data-col-links class="space-y-2 pl-2">${renderLinkRows(col.links, 'footer')}</div>
      </div>`,
    )
    .join('');
}

function renderSectionRows(sections: HomeSectionConfig[]): string {
  return sections
    .map(
      (section, index) => `
      <div data-section-row data-section-id="${section.id}" class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
        <div class="flex flex-wrap items-center gap-3">
          <label class="inline-flex items-center gap-1.5 text-sm font-medium">
            <input type="checkbox" data-field="visible" ${section.visible ? 'checked' : ''} class="h-4 w-4" />
            <span>${escapeHtml(SECTION_LABELS[section.id])}</span>
          </label>
          <span class="text-[11px] text-[var(--text-muted)] font-mono">${section.id}</span>
          <div class="flex items-center gap-1 ml-auto shrink-0">
            <button type="button" data-section-move="-1" data-index="${index}" aria-label="উপরে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↑</button>
            <button type="button" data-section-move="1" data-index="${index}" aria-label="নিচে" class="h-8 w-8 rounded-md border border-[var(--border-strong)] text-xs hover:bg-[var(--bg-surface)] cursor-pointer">↓</button>
          </div>
        </div>
        <div class="grid gap-2 sm:grid-cols-2">
          <input data-field="title" type="text" value="${escapeHtml(section.title)}" placeholder="শিরোনাম" aria-label="সেকশন শিরোনাম" class="h-9 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
          <input data-field="subtitle" type="text" value="${escapeHtml(section.subtitle)}" placeholder="উপ-শিরোনাম / বর্ণনা" aria-label="সেকশন বর্ণনা" class="h-9 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
        </div>
      </div>`,
    )
    .join('');
}

function renderImagePicker(
  id: string,
  label: string,
  hint: string,
  currentUrl: string,
  pending: string | null,
): string {
  const preview = pending === null ? currentUrl : pending;
  return `
    <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
      <p class="text-xs font-medium mb-2">${escapeHtml(label)}</p>
      <div class="flex items-center gap-3">
        <div class="h-14 w-14 shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] grid place-items-center overflow-hidden">
          ${preview ? `<img id="${id}-preview" src="${escapeHtml(preview)}" alt="" class="h-full w-full object-contain" />` : `<span id="${id}-preview-empty" class="text-[10px] text-[var(--text-muted)]">নেই</span>`}
        </div>
        <div class="min-w-0 flex-1 space-y-1.5">
          <input id="${id}-file" type="file" accept="image/jpeg,image/png,image/webp" class="block w-full text-xs text-[var(--text-secondary)] file:mr-2 file:px-2.5 file:py-1.5 file:rounded-md file:border file:border-[var(--border-strong)] file:bg-[var(--bg-reading)] file:text-xs file:cursor-pointer" />
          <div class="flex items-center gap-2">
            <button type="button" id="${id}-clear" class="text-[11px] text-[var(--status-error)] hover:underline cursor-pointer">ছবি সরান</button>
            <span class="text-[11px] text-[var(--text-muted)]">${escapeHtml(hint)}</span>
          </div>
        </div>
      </div>
    </div>`;
}

function renderSiteTab(): string {
  const { settings } = getDb();
  if (!siteNavDraft) siteNavDraft = getNavLinks();
  if (!siteFooterDraft) siteFooterDraft = getFooterLinks();
  if (!siteSocialDraft) siteSocialDraft = getFooterChrome().social;
  if (!siteColumnDraft) siteColumnDraft = getFooterChrome().columns;
  if (!siteSectionDraft) siteSectionDraft = getHomeSections();
  const announcement = getAnnouncement() || DEFAULT_ANNOUNCEMENT;
  const header = getHeaderChrome();
  const hero = getHeroChrome();
  const footer = getFooterChrome();
  const copyright = settings.footerCopyright ?? '';

  return `
    <form id="site-form" class="space-y-6">
      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">ব্র্যান্ড ও হেডার</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">লোগো, সাইটের নাম, ট্যাগলাইন এবং হেডারে কোন উপাদান দেখাবে তা ঠিক করুন।</p>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-3">
            ${renderImagePicker('site-logo', 'লোগো (ঐচ্ছিক)', 'PNG/WebP, সর্বোচ্চ ৫MB', header.logoUrl, siteLogoDraft)}
            <div>
              <label for="site-logo-alt" class="block text-xs font-medium mb-1">লোগোর অল্ট টেক্সট</label>
              <input id="site-logo-alt" type="text" value="${escapeHtml(settings.logoAlt || '')}" placeholder="পরিসর লোগো" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
            </div>
          </div>
          <div class="space-y-3">
            <div>
              <label for="site-name" class="block text-xs font-medium mb-1">সাইটের নাম</label>
              <input id="site-name" type="text" value="${escapeHtml(settings.siteName)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
            </div>
            <div>
              <label for="site-tagline" class="block text-xs font-medium mb-1">ট্যাগলাইন</label>
              <input id="site-tagline" type="text" value="${escapeHtml(settings.siteTagline)}" placeholder="পড়ুন · শুনুন · ভাবুন" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
            </div>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap gap-4">
          <label class="inline-flex items-center gap-2 text-sm"><input id="site-show-search" type="checkbox" ${header.showSearch ? 'checked' : ''} class="h-4 w-4" /><span>অনুসন্ধান বাটন</span></label>
          <label class="inline-flex items-center gap-2 text-sm"><input id="site-show-theme" type="checkbox" ${header.showThemeToggle ? 'checked' : ''} class="h-4 w-4" /><span>থিম সুইচার</span></label>
          <label class="inline-flex items-center gap-2 text-sm"><input id="site-show-auth" type="checkbox" ${header.showAuthButton ? 'checked' : ''} class="h-4 w-4" /><span>লগইন বাটন</span></label>
          <label class="inline-flex items-center gap-2 text-sm"><input id="site-world-menu" type="checkbox" ${isWorldMenuVisible() ? 'checked' : ''} class="h-4 w-4" /><span>বিশ্ব ও দেশ ড্রপডাউন</span></label>
          <label class="inline-flex items-center gap-2 text-sm"><input id="site-pillars-menu" type="checkbox" ${isPillarsMenuVisible() ? 'checked' : ''} class="h-4 w-4" /><span>স্তম্ভসমূহ ড্রপডাউন</span></label>
        </div>

        <div class="mt-5 pt-4 border-t border-[var(--border-hairline)]">
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h3 class="text-sm font-semibold text-[var(--text-primary)]">হেডার মেনু</h3>
              <p class="text-xs text-[var(--text-muted)]">ওপরের নেভিগেশন ও মোবাইল মেনু — দুটোই এখান থেকেই তৈরি হয়। সাবমেনু দিলে ডেস্কটপে ড্রপডাউন হবে।</p>
            </div>
            <button type="button" id="site-nav-add" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
              ${icons.plus('w-3.5 h-3.5')}<span>লিংক যোগ করুন</span>
            </button>
          </div>
          <div id="site-nav-rows" class="space-y-2">${renderNavRows(siteNavDraft)}</div>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">হিরো সেকশন</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">মূলপাতার প্রথম অংশ: শিরোনাম, বর্ণনা, ব্যাকগ্রাউন্ড ও দুটি বাটন।</p>

        <div class="space-y-3">
          <div>
            <label for="site-hero-title" class="block text-xs font-medium mb-1">হিরো শিরোনাম</label>
            <input id="site-hero-title" type="text" value="${escapeHtml(hero.headline)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label for="site-hero-sub" class="block text-xs font-medium mb-1">হিরো বর্ণনা</label>
            <textarea id="site-hero-sub" rows="3" class="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">${escapeHtml(hero.subtitle)}</textarea>
          </div>

          <div class="grid gap-3 sm:grid-cols-[240px_1fr]">
            <div>
              <label for="site-hero-bg-mode" class="block text-xs font-medium mb-1">ব্যাকগ্রাউন্ড</label>
              <select id="site-hero-bg-mode" class="w-full h-10 px-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">
                <option value="none" ${hero.backgroundMode === 'none' ? 'selected' : ''}>সাদামাটা</option>
                <option value="image" ${hero.backgroundMode === 'image' ? 'selected' : ''}>ছবি</option>
                <option value="gradient" ${hero.backgroundMode === 'gradient' ? 'selected' : ''}>গ্রেডিয়েন্ট</option>
                <option value="solid" ${hero.backgroundMode === 'solid' ? 'selected' : ''}>এক রঙ</option>
              </select>
            </div>
            <div class="grid gap-2 sm:grid-cols-2">
              <div>
                <label for="site-hero-grad-from" class="block text-xs font-medium mb-1">গ্রেডিয়েন্ট শুরু</label>
                <input id="site-hero-grad-from" type="color" value="${escapeHtml(hero.gradientFrom)}" class="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1" />
              </div>
              <div>
                <label for="site-hero-grad-to" class="block text-xs font-medium mb-1">গ্রেডিয়েন্ট শেষ</label>
                <input id="site-hero-grad-to" type="color" value="${escapeHtml(hero.gradientTo)}" class="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1" />
              </div>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            ${renderImagePicker('site-hero-image', 'হিরো ছবি', 'চওড়া ছবি সবচেয়ে ভালো দেখায়', hero.imageUrl, siteHeroImageDraft)}
            <div class="space-y-2">
              <div>
                <label for="site-hero-image-alt" class="block text-xs font-medium mb-1">ছবির অল্ট টেক্সট</label>
                <input id="site-hero-image-alt" type="text" value="${escapeHtml(hero.imageAlt)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
              </div>
              <div>
                <label for="site-hero-solid" class="block text-xs font-medium mb-1">এক রঙের ব্যাকগ্রাউন্ড</label>
                <input id="site-hero-solid" type="color" value="${escapeHtml(hero.solidColor)}" class="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1" />
              </div>
            </div>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
              <p class="text-xs font-semibold">প্রধান বাটন</p>
              <input id="site-cta-text" type="text" value="${escapeHtml(hero.ctaText)}" placeholder="প্রবন্ধ পড়ুন" class="w-full h-9 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
              <input id="site-cta-href" type="text" value="${escapeHtml(hero.ctaHref)}" placeholder="/archives" class="w-full h-9 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-mono" />
              <label class="inline-flex items-center gap-1.5 text-[11px]"><input id="site-cta-visible" type="checkbox" ${hero.ctaVisible ? 'checked' : ''} class="h-3.5 w-3.5" />বাটন দেখাবে</label>
            </div>
            <div class="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-2">
              <p class="text-xs font-semibold">দ্বিতীয় বাটন (ঐচ্ছিক)</p>
              <input id="site-cta2-text" type="text" value="${escapeHtml(hero.secondaryCtaText)}" placeholder="আর্কাইভ দেখুন" class="w-full h-9 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
              <input id="site-cta2-href" type="text" value="${escapeHtml(hero.secondaryCtaHref)}" placeholder="/archives" class="w-full h-9 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-mono" />
              <p class="text-[11px] text-[var(--text-muted)]">লেখা ও লিংক দুটোই দিলে বাটন দেখাবে।</p>
            </div>
          </div>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">হোমপেজ সেকশন</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">সেকশন দেখান/লুকান, শিরোনাম বদলান এবং ↑↓ দিয়ে ক্রম বদলান।</p>
        <div id="site-section-rows" class="space-y-2">${renderSectionRows(siteSectionDraft)}</div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">ফুটার</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">ফুটারের লোগো, যোগাযোগের ইমেইল, সোশ্যাল লিংক ও একাধিক লিংক কলাম।</p>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-3">
            ${renderImagePicker('site-footer-logo', 'ফুটার লোগো (ঐচ্ছিক)', 'খালি রাখলে হেডারের লোগো/মার্ক ব্যবহার হবে', footer.logoUrl, siteFooterLogoDraft)}
          </div>
          <div class="space-y-3">
            <div>
              <label for="site-footer-email" class="block text-xs font-medium mb-1">যোগাযোগের ইমেইল</label>
              <input id="site-footer-email" type="email" value="${escapeHtml(settings.contactEmail)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
            </div>
          </div>
        </div>

        <div class="mt-5 pt-4 border-t border-[var(--border-hairline)]">
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h3 class="text-sm font-semibold text-[var(--text-primary)]">সোশ্যাল লিংক</h3>
              <p class="text-xs text-[var(--text-muted)]">আইকনসহ দেখানো হবে। লিংক খালি থাকলে আইকন দেখাবে না।</p>
            </div>
            <button type="button" id="site-social-add" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
              ${icons.plus('w-3.5 h-3.5')}<span>সোশ্যাল লিংক যোগ করুন</span>
            </button>
          </div>
          <div id="site-social-rows" class="space-y-2">${renderSocialRows(siteSocialDraft)}</div>
        </div>

        <div class="mt-5 pt-4 border-t border-[var(--border-hairline)]">
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <h3 class="text-sm font-semibold text-[var(--text-primary)]">ফুটার লিংক কলাম</h3>
              <p class="text-xs text-[var(--text-muted)]">একাধিক কলাম যোগ করে প্রতিটিতে লিংক সাজান।</p>
            </div>
            <button type="button" id="site-col-add" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
              ${icons.plus('w-3.5 h-3.5')}<span>কলাম যোগ করুন</span>
            </button>
          </div>
          <div id="site-column-rows" class="space-y-3">${renderColumnRows(siteColumnDraft)}</div>
        </div>

        <div class="mt-5 pt-4 border-t border-[var(--border-hairline)] grid gap-4 sm:grid-cols-2">
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <h3 class="text-sm font-semibold text-[var(--text-primary)]">লিগ্যাল লিংক</h3>
              <button type="button" id="site-footer-add" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-strong)] text-[11px] font-medium hover:bg-[var(--bg-surface)] cursor-pointer">${icons.plus('w-3 h-3')}<span>যোগ করুন</span></button>
            </div>
            <div id="site-footer-rows" class="space-y-2">${renderLinkRows(siteFooterDraft, 'footer')}</div>
          </div>
          <div>
            <label for="site-copyright" class="block text-xs font-medium mb-1">কপিরাইট লাইন</label>
            <input id="site-copyright" type="text" value="${escapeHtml(copyright)}" placeholder="© {year} {site} — সর্বস্বত্ব সংরক্ষিত।" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
            <p class="mt-1.5 text-[11px] text-[var(--text-muted)]"><code>{year}</code> ও <code>{site}</code> নিজে থেকেই বসে যাবে।</p>
          </div>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">সার্চ ও সোশ্যাল (SEO)</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">সাইটের ডিফল্ট কীওয়ার্ড ও শেয়ার ছবি। পাতার বিবরণ হিসেবে হিরো বর্ণনা ব্যবহৃত হয়।</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="site-seo-keywords" class="block text-xs font-medium mb-1">কীওয়ার্ড (কমা দিয়ে আলাদা)</label>
            <input id="site-seo-keywords" type="text" value="${escapeHtml(getSeoConfig().keywords)}" placeholder="বাংলা প্রবন্ধ, বিজ্ঞান, ইতিহাস" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          ${renderImagePicker('site-og-image', 'শেয়ার ছবি (og:image)', '১২০০×৬৩০ অনুপাত ভালো', getSeoConfig().ogImage, siteOgImageDraft)}
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">ঘোষণা বার</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">হেডারের নিচে সব পাতায় দেখানো হবে। দর্শক বন্ধ করতে পারবে।</p>
        <label class="inline-flex items-center gap-2 text-sm mb-3">
          <input id="site-ann-enabled" type="checkbox" ${announcement.enabled ? 'checked' : ''} class="h-4 w-4" />
          <span>ঘোষণা চালু রাখুন</span>
        </label>
        <div class="grid gap-3 sm:grid-cols-[1fr_240px]">
          <div>
            <label for="site-ann-text" class="block text-xs font-medium mb-1">বার্তা</label>
            <input id="site-ann-text" type="text" value="${escapeHtml(announcement.text)}" placeholder="যেমন: নতুন সংখ্যা প্রকাশিত হয়েছে" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label for="site-ann-href" class="block text-xs font-medium mb-1">লিংক (ঐচ্ছিক)</label>
            <input id="site-ann-href" type="text" value="${escapeHtml(announcement.href)}" placeholder="/archives" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono" />
          </div>
        </div>
      </div>

      <div class="flex items-center gap-3">
        <button type="submit" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold hover:opacity-90 cursor-pointer">
          ${icons.check('w-4 h-4')}<span>সেটিংস সংরক্ষণ করুন</span>
        </button>
        <button type="button" id="site-reset" class="px-4 py-2.5 rounded-lg border border-[var(--border-strong)] text-sm hover:bg-[var(--bg-surface)] cursor-pointer">ডিফল্ট ফিরিয়ে আনুন</button>
      </div>
    </form>`;
}
function renderPagesTab(): string {
  const pages = getCustomPages();
  const editing = editingPageId ? pages.find((page) => page.id === editingPageId) : undefined;

  return `
    <div class="space-y-6">
      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <div class="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 class="text-sm font-bold text-[var(--text-primary)] mb-1">পাতা</h2>
            <p class="text-xs text-[var(--text-muted)]">অতিরিক্ত পাতা তৈরি করুন — <code>/p/ঠিকানা</code> লিংকে প্রকাশ পাবে। নেভিগেশন বা ফুটারে লিংক যোগ করতে "সাইট ও নেভিগেশন" ট্যাব ব্যবহার করুন।</p>
          </div>
          <button type="button" data-new-page class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
            ${icons.plus('w-3.5 h-3.5')}<span>নতুন পাতা</span>
          </button>
        </div>

        ${
          pages.length === 0
            ? `<p class="text-sm text-[var(--text-muted)] py-6 text-center">এখনো কোনো অতিরিক্ত পাতা নেই।</p>`
            : `<div class="space-y-2">
                ${pages
                  .map(
                    (page) => `
                  <div class="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-semibold text-[var(--text-primary)] truncate">${escapeHtml(page.title)}</span>
                        <span class="text-[10px] px-1.5 py-0.5 rounded-full ${page.isPublished ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'}">${page.isPublished ? 'প্রকাশিত' : 'খসড়া'}</span>
                      </div>
                      <p class="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">/p/${escapeHtml(page.slug)}</p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <a href="/p/${escapeHtml(page.slug)}" target="_blank" rel="noopener" class="h-8 px-2.5 inline-flex items-center rounded-md border border-[var(--border-strong)] text-[11px] hover:bg-[var(--bg-surface)]">দেখুন</a>
                      <button type="button" data-edit-page="${escapeHtml(page.id)}" class="h-8 px-2.5 rounded-md border border-[var(--border-strong)] text-[11px] hover:bg-[var(--bg-surface)] cursor-pointer">সম্পাদনা</button>
                      <button type="button" data-del-page="${escapeHtml(page.id)}" class="h-8 w-8 rounded-md border border-[var(--status-error,#dc2626)]/40 text-xs text-[var(--status-error)] hover:bg-[var(--status-error-bg)] cursor-pointer" aria-label="মুছুন">✕</button>
                    </div>
                  </div>`,
                  )
                  .join('')}
              </div>`
        }
      </div>

      <form id="page-form" class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 space-y-3">
        <h2 class="text-sm font-bold text-[var(--text-primary)]">${editing ? 'পাতা সম্পাদনা' : 'নতুন পাতা'}</h2>
        <input id="page-id" type="hidden" value="${escapeHtml(editing?.id || '')}" />
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="page-title" class="block text-xs font-medium mb-1">শিরোনাম</label>
            <input id="page-title" type="text" value="${escapeHtml(editing?.title || '')}" required class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label for="page-slug" class="block text-xs font-medium mb-1">ঠিকানা (slug)</label>
            <div class="flex items-center gap-2">
              <input id="page-slug" type="text" value="${escapeHtml(editing?.slug || '')}" placeholder="about-us" required class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono" />
              <button type="button" id="page-slug-from-title" class="h-10 px-2.5 shrink-0 rounded-lg border border-[var(--border-strong)] text-[11px] hover:bg-[var(--bg-surface)] cursor-pointer whitespace-nowrap">শিরোনাম থেকে</button>
            </div>
          </div>
        </div>
        <div>
          <label for="page-subtitle" class="block text-xs font-medium mb-1">সংক্ষিপ্ত বর্ণনা (SEO description)</label>
          <input id="page-subtitle" type="text" value="${escapeHtml(editing?.subtitle || '')}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
        </div>
        <div>
          <label for="page-body" class="block text-xs font-medium mb-1">বিষয়বস্তু (HTML)</label>
          <textarea id="page-body" rows="14" class="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono">${escapeHtml(editing?.bodyHtml || '')}</textarea>
          <p class="mt-1 text-[11px] text-[var(--text-muted)]">&lt;h2&gt;, &lt;p&gt;, &lt;ul&gt;, &lt;a&gt;, &lt;strong&gt; — এই ট্যাগগুলো ব্যবহার করা যাবে। অনিরাপদ স্ক্রিপ্ট স্বয়ংক্রিয়ভাবে বাদ যাবে।</p>
        </div>
        <label class="inline-flex items-center gap-2 text-sm">
          <input id="page-published" type="checkbox" ${editing ? (editing.isPublished ? 'checked' : '') : 'checked'} class="h-4 w-4" />
          <span>প্রকাশিত</span>
        </label>
        <div class="flex items-center gap-2 pt-1">
          <button type="submit" class="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold hover:opacity-90 cursor-pointer">
            ${icons.check('w-4 h-4')}<span>${editing ? 'হালনাগাদ করুন' : 'পাতা তৈরি করুন'}</span>
          </button>
          ${editing ? `<button type="button" id="page-cancel" class="px-4 py-2 rounded-lg border border-[var(--border-strong)] text-sm hover:bg-[var(--bg-surface)] cursor-pointer">বাতিল</button>` : ''}
        </div>
      </form>
    </div>`;
}

function renderSettingsTab(): string {
  const { settings } = getDb();
  const accents: { id: AccentPreset; label: string; swatch: string }[] = [
    { id: 'lapis', label: 'পরিসর সবুজ', swatch: '#216e57' },
    { id: 'forest', label: 'ফরেস্ট ইঙ্ক', swatch: '#14532d' },
    { id: 'bronze', label: 'অ্যান্টিক ব্রোঞ্জ', swatch: '#7c3f10' },
  ];

  return `
    <div class="space-y-6">
      <form id="admin-settings-form" class="p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-4">
        <h2 class="font-editorial text-xl font-semibold pb-3 border-b border-[var(--border-hairline)]">সাইট সেটিংস</h2>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label for="st-name" class="block text-sm font-medium mb-1">সাইটের নাম</label>
            <input id="st-name" type="text" value="${escapeHtml(settings.siteName)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
          <div>
            <label for="st-email" class="block text-sm font-medium mb-1">যোগাযোগের ইমেইল</label>
            <input id="st-email" type="email" value="${escapeHtml(settings.contactEmail)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
          </div>
        </div>

        <div>
          <label for="st-tagline" class="block text-sm font-medium mb-1">সংক্ষিপ্ত ট্যাগলাইন</label>
          <input id="st-tagline" type="text" value="${escapeHtml(settings.siteTagline)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
        </div>

        <div>
          <label for="st-hero-title" class="block text-sm font-medium mb-1">মূলপাতার শিরোনাম</label>
          <input id="st-hero-title" type="text" value="${escapeHtml(settings.heroHeadline)}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" />
        </div>

        <div>
          <label for="st-hero-sub" class="block text-sm font-medium mb-1">মূলপাতার উপশিরোনাম</label>
          <textarea id="st-hero-sub" rows="2" class="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">${escapeHtml(settings.heroSubtitle)}</textarea>
        </div>

        <div>
          <label for="st-disclaimer" class="block text-sm font-medium mb-1">সম্পাদকীয় সতর্কবার্তা</label>
          <textarea id="st-disclaimer" rows="2" class="w-full p-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">${escapeHtml(settings.editorialDisclaimer)}</textarea>
        </div>

        <div>
          <span class="block text-sm font-medium mb-2">প্রাধান্য রং (কনট্রাস্ট পরীক্ষিত ৩টি প্রিসেট)</span>
          <div class="flex flex-wrap gap-3">
            ${accents
              .map(
                (a) => `
              <label class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border cursor-pointer ${settings.accentPreset === a.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)]'}">
                <input type="radio" name="st-accent" value="${a.id}" ${settings.accentPreset === a.id ? 'checked' : ''} class="accent-[var(--accent)]" />
                <span class="w-3.5 h-3.5 rounded-full" style="background:${a.swatch}"></span>
                <span class="text-sm">${a.label}</span>
              </label>`,
              )
              .join('')}
          </div>
        </div>

        <label class="inline-flex items-center gap-2 text-sm cursor-pointer">
          <input id="st-show-empty" type="checkbox" ${settings.showEmptyTopicsInNav ? 'checked' : ''} class="w-4 h-4 accent-[var(--accent)]" />
          <span>প্রবন্ধহীন খালি বিষয়গুলো মূলপাতার ফিল্টারেও দেখান</span>
        </label>

        <div class="pt-3 flex justify-end">
          <button type="submit" class="px-6 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium cursor-pointer">সেটিংস সংরক্ষণ করুন</button>
        </div>
      </form>

      <!-- Backup & PostgreSQL SQL Export -->
      <div class="p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-4">
        <h2 class="font-editorial text-xl font-semibold">ডেটাবেস এক্সপোর্ট ও সংরক্ষণ</h2>
        <p class="text-sm text-[var(--text-secondary)]">
          যেকোনো সময় সম্পূর্ণ কনটেন্ট ব্যাকআপ নিতে পারেন অথবা Supabase PostgreSQL-এ ইমপোর্ট করার জন্য ১২টি স্তম্ভ ও ১৪০টি বিষয়ের SQL ফাইল ডাউনলোড করতে পারেন।
        </p>
        <div class="flex flex-wrap gap-3">
          <button type="button" id="export-sql-btn" class="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border-strong)] text-sm font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
            ${icons.download('w-4 h-4')}
            <span>Seed SQL ডাউনলোড</span>
          </button>
          <button type="button" id="export-json-btn" class="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--border-strong)] text-sm font-medium hover:bg-[var(--bg-surface)] cursor-pointer">
            ${icons.download('w-4 h-4')}
            <span>JSON ব্যাকআপ ডাউনলোড</span>
          </button>
          ${isSupabaseConfigured() ? '' : `<button type="button" id="reset-demo-btn" class="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--status-error)]/40 text-sm font-medium text-[var(--status-error)] hover:bg-[var(--status-error-bg)] cursor-pointer">প্রাথমিক ডেমো ডেটা ফিরিয়ে আনুন</button>`}
        </div>
        ${isSupabaseConfigured() ? '' : `<div id="reset-confirm-row" class="hidden pt-3 flex items-center justify-between gap-4 text-sm border-t border-[var(--border-hairline)]">
          <span>সব স্থানীয় পরিবর্তন মুছে প্রাথমিক ডেমো ডেটা ফিরিয়ে আনবেন?</span>
          <div class="flex gap-2">
            <button type="button" id="reset-confirm-yes" class="px-3.5 py-1.5 rounded-lg bg-[var(--status-error)] text-white text-xs font-medium cursor-pointer">হ্যাঁ, রিসেট করুন</button>
            <button type="button" id="reset-confirm-no" class="px-3.5 py-1.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer">বাতিল</button>
          </div>
        </div>`}
      </div>
    </div>
  `;
}

async function finishRemoteSave(
  message: string,
  onSuccess: () => void,
  onFailure: () => void = onSuccess,
): Promise<void> {
  try {
    await flushRemoteWrites();
    showToast(message, 'success');
    onSuccess();
  } catch (error) {
    showToast(`ডেটাবেসে সংরক্ষণ ব্যর্থ: ${error instanceof Error ? error.message : 'অজানা সমস্যা'}`, 'error');
    await initializeRemoteData().catch(() => undefined);
    onFailure();
  }
}

// ---------------------------------------------------------------- bulk import

interface ImportRow {
  title: string;
  slug: string;
  summary: string;
  bodyHtml: string;
  pillar: string;
  topic: string;
  authorName: string;
  status: string;
  tags: string[];
  coverImageUrl: string;
  errors: string[];
}

let importRows: ImportRow[] | null = null;
let importRawText = '';

const IMPORT_HEADERS = ['title', 'slug', 'summary', 'body', 'pillar', 'topic', 'author', 'status', 'tags', 'cover'];

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells.map((value) => value.trim());
}

/** Accepts CSV (header row) or a JSON array of objects and validates each row. */
function parseImportText(text: string): { rows: ImportRow[]; error?: string } {
  const db = getDb();
  const trimmed = text.trim();
  if (!trimmed) return { rows: [], error: 'ফাইল বা টেক্সট খালি।' };

  let records: Record<string, unknown>[] = [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      records = Array.isArray(parsed) ? parsed : [parsed];
    } catch (error) {
      return { rows: [], error: `JSON পার্স করা যায়নি: ${(error as Error).message}` };
    }
  } else {
    const lines = trimmed.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) return { rows: [], error: 'CSV-তে হেডার সারি ও অন্তত একটি ডেটা সারি দরকার।' };
    const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase());
    records = lines.slice(1).map((line) => {
      const cells = splitCsvLine(line);
      const record: Record<string, unknown> = {};
      headers.forEach((header, index) => {
        record[header] = cells[index] ?? '';
      });
      return record;
    });
  }

  const rows = records.map((record): ImportRow => {
    const pick = (...keys: string[]): string => {
      for (const key of keys) {
        const value = record[key] ?? record[key.toUpperCase()];
        if (typeof value === 'string' && value.trim()) return value.trim();
        if (typeof value === 'number') return String(value);
      }
      return '';
    };
    const rawTags = record.tags ?? record.Tags ?? '';
    const tags = Array.isArray(rawTags)
      ? rawTags.map((tag) => String(tag).trim()).filter(Boolean)
      : String(rawTags || '')
          .split(/[,;]/)
          .map((tag) => tag.trim())
          .filter(Boolean);
    const row: ImportRow = {
      title: pick('title', 'শিরোনাম'),
      slug: pick('slug'),
      summary: pick('summary', 'excerpt', 'সারাংশ'),
      bodyHtml: pick('body', 'body_html', 'content', 'বিষয়বস্তু'),
      pillar: pick('pillar', 'category', 'বিভাগ'),
      topic: pick('topic', 'tag_topic', 'বিষয়'),
      authorName: pick('author', 'author_name', 'লেখক'),
      status: (pick('status', 'অবস্থা') || 'draft').toLowerCase(),
      tags,
      coverImageUrl: pick('cover', 'cover_image_url', 'image'),
      errors: [],
    };
    if (!row.title) row.errors.push('শিরোনাম নেই');
    if (!row.summary) row.errors.push('সারাংশ নেই');
    if (!['draft', 'pending', 'scheduled', 'published'].includes(row.status)) {
      row.errors.push(`অবস্থা অজানা: ${row.status}`);
    }
    if (!resolvePillar(row.pillar)) row.errors.push(`বিভাগ মেলেনি: ${row.pillar || '—'}`);
    return row;
  });

  return { rows };
}

/** Matches an imported category by slug, full name, or a distinctive part of the name. */
function resolvePillar(text: string): Pillar | undefined {
  const db = getDb();
  const needle = text.trim().toLowerCase();
  if (!needle) return undefined;
  return (
    db.pillars.find((pillar) => pillar.slug === needle) ||
    db.pillars.find((pillar) => pillar.nameBn === text.trim() || pillar.nameEn.toLowerCase() === needle) ||
    db.pillars.find((pillar) => pillar.nameBn.startsWith(text.trim())) ||
    db.pillars.find((pillar) => pillar.nameBn.includes(text.trim()) || pillar.nameEn.toLowerCase().includes(needle))
  );
}

function resolveTopic(pillarId: string, text: string): Topic | undefined {
  const topics = getDb().topics.filter((topic) => topic.pillarId === pillarId);
  const needle = text.trim().toLowerCase();
  if (needle) {
    const hit =
      topics.find((topic) => topic.slug === needle) ||
      topics.find((topic) => topic.nameBn === text.trim() || topic.nameEn.toLowerCase() === needle) ||
      topics.find((topic) => topic.nameBn.includes(text.trim()));
    if (hit) return hit;
  }
  return topics[0];
}

function renderImportTab(): string {
  const db = getDb();
  const validRows = importRows?.filter((row) => row.errors.length === 0).length ?? 0;
  const invalidRows = importRows ? importRows.length - validRows : 0;

  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="font-editorial text-xl font-semibold">বাল্ক ইম্পোর্ট</h2>
          <p class="text-xs text-[var(--text-muted)] mt-1">CSV বা JSON ফাইল আপলোড করুন, প্রিভিউ দেখে যাচাই করুন, তারপর ডাটাবেজে ইম্পোর্ট করুন।</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" id="import-template-csv" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">CSV টেমপ্লেট</button>
          <button type="button" id="import-template-json" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">JSON টেমপ্লেট</button>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 space-y-4">
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span class="block text-xs font-medium mb-1">ফাইল (.csv / .json)</span>
            <input id="import-file" type="file" accept=".csv,.json,text/csv,application/json" class="block w-full text-sm" />
          </label>
          <div class="text-xs text-[var(--text-muted)] leading-relaxed">
            কলাম: <code class="text-[11px]">${IMPORT_HEADERS.join(', ')}</code><br />
            বিভাগের নাম বাংলা/ইংরেজি বা slug দিলেও চলবে। বর্তমানে ${toBnDigits(db.pillars.length)}টি বিভাগ আছে।
          </div>
        </div>
        <label class="block">
          <span class="block text-xs font-medium mb-1">অথবা সরাসরি পেস্ট করুন</span>
          <textarea id="import-text" rows="7" spellcheck="false" class="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-mono" placeholder="title,summary,pillar,status&#10;নতুন প্রবন্ধ,সংক্ষিপ্ত সারাংশ,সংস্কৃতি,draft">${escapeHtml(importRawText)}</textarea>
        </label>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="import-preview" class="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 cursor-pointer">প্রিভিউ দেখুন</button>
          ${
            importRows
              ? `<button type="button" id="import-run" ${validRows === 0 ? 'disabled' : ''} class="px-4 py-2 rounded-lg bg-[var(--status-success)] text-white text-sm font-medium hover:opacity-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">${toBnDigits(validRows)}টি ইম্পোর্ট করুন</button>
                 <button type="button" id="import-clear" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">বাতিল</button>`
              : ''
          }
        </div>
      </div>

      ${
        importRows
          ? `<div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-sm">
          <span class="font-semibold">প্রিভিউ (${toBnDigits(importRows.length)} সারি)</span>
          <span class="text-xs">
            <span class="text-[var(--status-success)]">${toBnDigits(validRows)} বৈধ</span>
            ${invalidRows ? `<span class="text-[var(--status-error)]"> · ${toBnDigits(invalidRows)} ত্রুটিপূর্ণ</span>` : ''}
          </span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-[var(--bg-surface)]/70 text-xs text-[var(--text-muted)]">
              <tr>
                <th class="px-4 py-2.5 font-medium">#</th>
                <th class="px-4 py-2.5 font-medium">শিরোনাম</th>
                <th class="px-4 py-2.5 font-medium">বিভাগ</th>
                <th class="px-4 py-2.5 font-medium">অবস্থা</th>
                <th class="px-4 py-2.5 font-medium">যাচাই</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-hairline)]">
              ${importRows
                .map(
                  (row, index) => `
                <tr class="${row.errors.length ? 'bg-[var(--status-error-bg)]/40' : ''}">
                  <td class="px-4 py-2.5 tabular-nums text-xs text-[var(--text-muted)]">${toBnDigits(index + 1)}</td>
                  <td class="px-4 py-2.5">
                    <div class="font-medium text-[var(--text-primary)]">${escapeHtml(row.title || '—')}</div>
                    <div class="text-xs text-[var(--text-muted)] mt-0.5">${escapeHtml(row.summary.slice(0, 70))}</div>
                  </td>
                  <td class="px-4 py-2.5 text-xs">${escapeHtml(row.pillar || '—')}</td>
                  <td class="px-4 py-2.5 text-xs">${escapeHtml(row.status)}</td>
                  <td class="px-4 py-2.5 text-xs ${row.errors.length ? 'text-[var(--status-error)]' : 'text-[var(--status-success)]'}">
                    ${row.errors.length ? escapeHtml(row.errors.join(' · ')) : 'ঠিক আছে'}
                  </td>
                </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>`
          : ''
      }
    </div>
  `;
}

// ------------------------------------------------------------------- series

let editingSeriesId: string | null = null;

function renderSeriesTab(): string {
  const db = getDb();
  const list = db.settings.seriesList || [];
  const audioPosts = db.posts.filter((post) => post.audioUrl);
  const editing = editingSeriesId ? list.find((item) => item.id === editingSeriesId) : undefined;

  return `
    <div class="space-y-6">
      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="font-editorial text-xl font-semibold mb-1">${editing ? 'সিরিজ সম্পাদনা' : 'নতুন সিরিজ'}</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">একাধিক প্রবন্ধকে ধারাবাহিকতায় বাঁধতে সিরিজ ব্যবহার করুন। অডিও সংস্করণ প্রতিটি প্রবন্ধের এডিটরে যুক্ত হয়।</p>
        <form id="admin-series-form" class="grid gap-3 sm:grid-cols-2">
          <label class="block sm:col-span-1">
            <span class="block text-xs font-medium mb-1">সিরিজের নাম</span>
            <input id="series-title" value="${escapeHtml(editing?.title || '')}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" placeholder="যেমন: বাংলার নদী" />
          </label>
          <label class="block sm:col-span-1">
            <span class="block text-xs font-medium mb-1">Slug (ঐচ্ছিক)</span>
            <input id="series-slug" value="${escapeHtml(editing?.slug || '')}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" placeholder="banglar-nodi" />
          </label>
          <label class="block sm:col-span-2">
            <span class="block text-xs font-medium mb-1">বর্ণনা</span>
            <textarea id="series-description" rows="2" class="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" placeholder="সিরিজটি কী নিয়ে, কত পর্ব">${escapeHtml(editing?.description || '')}</textarea>
          </label>
          <div class="sm:col-span-2 flex items-center gap-2">
            <button type="submit" class="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 cursor-pointer">${editing ? 'আপডেট করুন' : 'সিরিজ যোগ করুন'}</button>
            ${
              editing
                ? '<button type="button" id="series-cancel" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">বাতিল</button>'
                : ''
            }
          </div>
        </form>
      </section>

      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 class="font-editorial text-lg font-semibold">সিরিজ তালিকা</h2>
          <span class="text-xs text-[var(--text-muted)]">${toBnDigits(list.length)}টি</span>
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${
            list.length
              ? list
                  .map(
                    (item) => `
              <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-[var(--text-primary)]">${escapeHtml(item.title)} <span class="text-xs text-[var(--text-muted)]">/series/${escapeHtml(item.slug)}</span></p>
                  ${item.description ? `<p class="text-xs text-[var(--text-secondary)] mt-0.5">${escapeHtml(item.description)}</p>` : ''}
                </div>
                <div class="flex items-center gap-3 text-xs shrink-0">
                  <span class="${item.isActive ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'}">${item.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</span>
                  <button type="button" data-series-toggle="${escapeHtml(item.id)}" class="text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${item.isActive ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'}</button>
                  <button type="button" data-series-edit="${escapeHtml(item.id)}" class="font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সম্পাদনা</button>
                  <button type="button" data-series-del="${escapeHtml(item.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
                </div>
              </div>`,
                  )
                  .join('')
              : '<p class="p-8 text-center text-sm text-[var(--text-muted)]">এখনো কোনো সিরিজ নেই।</p>'
          }
        </div>
      </section>

      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 class="font-editorial text-lg font-semibold">অডিও সংস্করণ</h2>
          <span class="text-xs text-[var(--text-muted)]">${toBnDigits(audioPosts.length)}টি প্রবন্ধে অডিও আছে</span>
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${
            audioPosts.length
              ? audioPosts
                  .map(
                    (post) => `
              <div class="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-[var(--text-primary)] truncate">${escapeHtml(post.audioTitle || post.title)}</p>
                  <p class="text-xs text-[var(--text-muted)] mt-0.5">${escapeHtml(POST_STATUS_LABEL[post.status])} · ${toBnDigits(Math.round((post.audioDurationSeconds || 0) / 60))} মিনিট · ${escapeHtml(post.audioMimeType || 'audio')}</p>
                </div>
                <button type="button" data-edit-post="${escapeHtml(post.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer shrink-0">এডিটরে যান</button>
              </div>`,
                  )
                  .join('')
              : '<p class="p-8 text-center text-sm text-[var(--text-muted)]">কোনো প্রবন্ধে এখনো অডিও যুক্ত হয়নি — এডিটরের অডিও অংশ থেকে যোগ করুন।</p>'
          }
        </div>
      </section>
    </div>
  `;
}

// -------------------------------------------------------------------- poems

let poemFilter: 'all' | 'poem' | 'quotes' = 'all';
let editingPoemId: string | null = null;
let poemSearch = '';

function renderPoemsTab(): string {
  const list = getDb().settings.poems || [];
  const editing = editingPoemId ? list.find((item) => item.id === editingPoemId) : undefined;
  const norm = normalizeBn(poemSearch);
  const visible = list
    .filter((item) => (poemFilter === 'all' ? true : item.kind === poemFilter))
    .filter((item) => (norm ? normalizeBn(`${item.title} ${item.body} ${item.author}`).includes(norm) : true))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return `
    <div class="space-y-6">
      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
        <h2 class="font-editorial text-xl font-semibold mb-1">${editing ? 'সম্পাদনা' : 'নতুন কবিতা বা মুক্তা'}</h2>
        <p class="text-xs text-[var(--text-muted)] mb-4">প্রবন্ধের বাইরে ছোট কবিতা ও উদ্ধৃতি-মুক্তা এখানে রাখুন।</p>
        <form id="admin-poem-form" class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span class="block text-xs font-medium mb-1">ধরন</span>
            <select id="poem-kind" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">
              <option value="poem" ${editing?.kind !== 'quotes' ? 'selected' : ''}>কবিতা</option>
              <option value="quotes" ${editing?.kind === 'quotes' ? 'selected' : ''}>মুক্তা</option>
            </select>
          </label>
          <label class="block">
            <span class="block text-xs font-medium mb-1">শিরোনাম / উৎস</span>
            <input id="poem-title" value="${escapeHtml(editing?.title || '')}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" placeholder="যেমন: নদীর কাছে" />
          </label>
          <label class="block sm:col-span-2">
            <span class="block text-xs font-medium mb-1">লেখক</span>
            <input id="poem-author" value="${escapeHtml(editing?.author || '')}" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" placeholder="লেখকের নাম" />
          </label>
          <label class="block sm:col-span-2">
            <span class="block text-xs font-medium mb-1">বিষয়বস্তু</span>
            <textarea id="poem-body" rows="5" class="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm" placeholder="কবিতা বা উদ্ধৃতি লিখুন">${escapeHtml(editing?.body || '')}</textarea>
          </label>
          <div class="sm:col-span-2 flex items-center gap-2">
            <button type="submit" class="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium hover:opacity-90 cursor-pointer">${editing ? 'আপডেট করুন' : 'সংরক্ষণ করুন'}</button>
            ${editing ? '<button type="button" id="poem-cancel" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">বাতিল</button>' : ''}
          </div>
        </form>
      </section>

      <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)]">
            ${(['all', 'poem', 'quotes'] as const)
              .map(
                (key) =>
                  `<button type="button" data-poem-filter="${key}" class="px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    poemFilter === key ? 'bg-[var(--bg-reading)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }">${key === 'all' ? 'সব' : key === 'poem' ? 'কবিতা' : 'মুক্তা'}</button>`,
              )
              .join('')}
          </div>
          <input id="poem-search" type="search" value="${escapeHtml(poemSearch)}" placeholder="খুঁজুন..." class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm sm:w-56" />
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${
            visible.length
              ? visible
                  .map(
                    (item) => `
              <article class="px-5 py-4">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <h3 class="text-sm font-semibold text-[var(--text-primary)]">
                    ${escapeHtml(item.title || 'শিরোনামহীন')}
                    <span class="ml-1 text-[10.5px] font-medium text-[var(--accent-text)]">${item.kind === 'quotes' ? 'মুক্তা' : 'কবিতা'}</span>
                  </h3>
                  <div class="flex items-center gap-3 text-xs">
                    <button type="button" data-poem-edit="${escapeHtml(item.id)}" class="font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সম্পাদনা</button>
                    <button type="button" data-poem-del="${escapeHtml(item.id)}" class="text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
                  </div>
                </div>
                <p class="text-sm text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">${escapeHtml(item.body)}</p>
                ${item.author ? `<p class="text-xs text-[var(--text-muted)] mt-2">— ${escapeHtml(item.author)}</p>` : ''}
              </article>`,
                  )
                  .join('')
              : '<p class="p-8 text-center text-sm text-[var(--text-muted)]">এই তালিকায় কিছু নেই।</p>'
          }
        </div>
      </section>
    </div>
  `;
}

// ----------------------------------------------------------------- calendar

let calendarMonth = new Date().toISOString().slice(0, 7);
let calendarSelectedDay: string | null = null;

function renderCalendarTab(): string {
  const db = getDb();
  const [yearText, monthText] = calendarMonth.split('-');
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  const first = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const leading = first.getUTCDay();
  const monthLabel = first.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  const byDay = new Map<string, Post[]>();
  for (const post of db.posts) {
    const stamp = post.status === 'scheduled' ? post.scheduledAt : post.publishedAt;
    if (!stamp) continue;
    if (post.status !== 'scheduled' && post.status !== 'published') continue;
    const key = new Date(stamp).toISOString().slice(0, 10);
    if (!key.startsWith(calendarMonth)) continue;
    const bucket = byDay.get(key) || [];
    bucket.push(post);
    byDay.set(key, bucket);
  }

  const cells: string[] = [];
  for (let i = 0; i < leading; i += 1) cells.push('<div class="h-16 rounded-lg bg-transparent"></div>');
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${calendarMonth}-${String(day).padStart(2, '0')}`;
    const posts = byDay.get(key) || [];
    const scheduled = posts.filter((post) => post.status === 'scheduled').length;
    const published = posts.filter((post) => post.status === 'published').length;
    const selected = calendarSelectedDay === key;
    cells.push(`
      <button type="button" data-cal-day="${key}" class="h-16 rounded-lg border ${selected ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)] bg-[var(--bg-reading)]'} p-1.5 text-left cursor-pointer hover:border-[var(--accent)]">
        <span class="text-[11px] tabular-nums text-[var(--text-muted)]">${toBnDigits(day)}</span>
        <div class="mt-1 space-y-0.5">
          ${published ? `<span class="block text-[10px] font-medium text-[var(--status-success)]">${toBnDigits(published)} প্রকাশিত</span>` : ''}
          ${scheduled ? `<span class="block text-[10px] font-medium text-[var(--accent-text)]">${toBnDigits(scheduled)} নির্ধারিত</span>` : ''}
        </div>
      </button>`);
  }

  const selectedPosts = calendarSelectedDay ? byDay.get(calendarSelectedDay) || [] : [];

  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-editorial text-xl font-semibold">প্রকাশনা ক্যালেন্ডার</h2>
          <p class="text-xs text-[var(--text-muted)] mt-1">${escapeHtml(monthLabel)} — নির্ধারিত ও প্রকাশিত কনটেন্ট এক নজরে।</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" id="cal-prev" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">← আগের</button>
          <button type="button" id="cal-today" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">এই মাস</button>
          <button type="button" id="cal-next" class="px-3 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">পরের →</button>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-4">
        <div class="grid grid-cols-7 gap-1.5 mb-1.5 text-center text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          ${['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'].map((day) => `<div>${day}</div>`).join('')}
        </div>
        <div class="grid grid-cols-7 gap-1.5">${cells.join('')}</div>
      </div>

      ${
        calendarSelectedDay
          ? `<div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h3 class="text-sm font-semibold">${escapeHtml(formatDhakaDate(`${calendarSelectedDay}T12:00:00Z`))}</h3>
          <span class="text-xs text-[var(--text-muted)]">${toBnDigits(selectedPosts.length)}টি কনটেন্ট</span>
        </div>
        <div class="divide-y divide-[var(--border-hairline)]">
          ${
            selectedPosts.length
              ? selectedPosts
                  .map(
                    (post) => `
              <div class="px-5 py-3 flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-[var(--text-primary)] truncate">${escapeHtml(post.title)}</p>
                  <p class="text-xs text-[var(--text-muted)]">${escapeHtml(POST_STATUS_LABEL[post.status])}</p>
                </div>
                <button type="button" data-edit-post="${escapeHtml(post.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer shrink-0">সম্পাদনা</button>
              </div>`,
                  )
                  .join('')
              : '<p class="p-6 text-center text-sm text-[var(--text-muted)]">এই দিনে কিছু নেই।</p>'
          }
        </div>
      </div>`
          : ''
      }
    </div>
  `;
}

// ---------------------------------------------------------------- analytics

let analyticsDays: 7 | 30 = 7;

function renderAnalyticsTab(): string {
  const db = getDb();
  const series = buildViewSeries(analyticsDays);
  const totalViews = series.reduce((sum, point) => sum + point.count, 0);
  const published = db.posts.filter((post) => post.status === 'published');
  const lifetimeViews = db.posts.reduce((sum, post) => sum + post.totalViews, 0);
  const topPosts = [...db.posts].sort((a, b) => b.totalViews - a.totalViews).slice(0, 8);
  const pillarRows = db.pillars
    .map((pillar) => {
      const posts = db.posts.filter((post) => post.pillarId === pillar.id);
      return {
        name: pillar.nameBn,
        posts: posts.length,
        views: posts.reduce((sum, post) => sum + post.totalViews, 0),
      };
    })
    .filter((row) => row.posts > 0)
    .sort((a, b) => b.views - a.views)
    .slice(0, 6);
  const peak = Math.max(1, ...pillarRows.map((row) => row.views));
  const subscribers = (db.newsletterSubscribers || []).length;

  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-editorial text-xl font-semibold">অ্যানালিটিক্স</h2>
          <p class="text-xs text-[var(--text-muted)] mt-1">বাস্তব পাঠ-ডেটা থেকে হিসাব করা মেট্রিক্স।</p>
        </div>
        <div class="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)]">
          ${([7, 30] as const)
            .map(
              (days) =>
                `<button type="button" data-analytics-days="${days}" class="px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  analyticsDays === days ? 'bg-[var(--bg-reading)] text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }">${toBnDigits(days)} দিন</button>`,
            )
            .join('')}
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        ${[
          { label: `${toBnDigits(analyticsDays)} দিনে পাঠ`, value: toBnDigits(totalViews) },
          { label: 'সর্বমোট পাঠ', value: toBnDigits(lifetimeViews) },
          { label: 'প্রকাশিত প্রবন্ধ', value: toBnDigits(published.length) },
          { label: 'নিউজলেটার সাবস্ক্রাইবার', value: toBnDigits(subscribers) },
        ]
          .map(
            (card) => `
          <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-4">
            <p class="text-[11.5px] text-[var(--text-muted)]">${card.label}</p>
            <p class="text-2xl font-bold tabular-nums text-[var(--text-primary)] mt-1">${card.value}</p>
          </div>`,
          )
          .join('')}
      </div>

      ${renderTrendChart(analyticsDays)}

      <div class="grid gap-5 lg:grid-cols-2">
        <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[var(--border-hairline)]">
            <h3 class="text-sm font-semibold">সর্বাধিক পঠিত</h3>
          </div>
          <div class="divide-y divide-[var(--border-hairline)]">
            ${
              topPosts.length
                ? topPosts
                    .map(
                      (post) => `
              <div class="px-5 py-2.5 flex items-center justify-between gap-3">
                <p class="text-sm text-[var(--text-primary)] truncate">${escapeHtml(post.title)}</p>
                <span class="text-xs tabular-nums text-[var(--text-muted)] shrink-0">${toBnDigits(post.totalViews)}</span>
              </div>`,
                    )
                    .join('')
                : '<p class="p-6 text-center text-sm text-[var(--text-muted)]">ডেটা নেই।</p>'
            }
          </div>
        </section>

        <section class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[var(--border-hairline)]">
            <h3 class="text-sm font-semibold">বিভাগভিত্তিক পাঠ</h3>
          </div>
          <div class="p-5 space-y-3">
            ${
              pillarRows.length
                ? pillarRows
                    .map(
                      (row) => `
              <div>
                <div class="flex items-center justify-between text-xs mb-1">
                  <span class="text-[var(--text-secondary)]">${escapeHtml(row.name)} <span class="text-[var(--text-muted)]">· ${toBnDigits(row.posts)}টি</span></span>
                  <span class="tabular-nums text-[var(--text-muted)]">${toBnDigits(row.views)}</span>
                </div>
                <div class="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                  <div class="h-full rounded-full bg-[var(--accent)]" style="width:${Math.max(4, Math.round((row.views / peak) * 100))}%"></div>
                </div>
              </div>`,
                    )
                    .join('')
                : '<p class="text-sm text-[var(--text-muted)]">ডেটা নেই।</p>'
            }
          </div>
        </section>
      </div>
    </div>
  `;
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function bindAdminDashboardEvents(rerender: () => void, navigate: (url: string) => void): void {
  // Logout
  document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
    logoutAdmin();
    showToast('সফলভাবে প্রস্থান করা হয়েছে।', 'info');
    navigate('/admin/login');
  });

  // Tab navigation
  document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = (btn.dataset.adminTab as AdminTab) || 'overview';
      const preset = btn.dataset.artPreset as (typeof articleFilter) | undefined;
      if (preset) articleFilter = preset;
      else if (activeTab === 'articles') articleFilter = 'all';
      const taxPreset = btn.dataset.taxPreset as 'pillars' | 'topics' | undefined;
      if (taxPreset) taxonomyPreset = taxPreset;
      adminNavOpen = false;
      if (activeTab !== 'editor') editingPostId = null;
      pendingDeletePostId = null;
      rerender();
    });
  });

  document.getElementById('admin-nav-toggle')?.addEventListener('click', () => {
    adminNavOpen = true;
    rerender();
  });
  document.getElementById('admin-nav-close')?.addEventListener('click', () => {
    adminNavOpen = false;
    rerender();
  });
  document.getElementById('admin-nav-overlay')?.addEventListener('click', () => {
    adminNavOpen = false;
    rerender();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-admin-new-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = 'editor';
      editingPostId = null;
      rerender();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-edit-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = 'editor';
      editingPostId = btn.dataset.editPost || null;
      rerender();
    });
  });

  // Articles tab controls
  document.querySelectorAll<HTMLButtonElement>('[data-art-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      articleFilter = (btn.dataset.artFilter as typeof articleFilter) || 'all';
      rerender();
    });
  });
  document.getElementById('admin-article-search')?.addEventListener('input', (e) => {
    articleSearch = (e.target as HTMLInputElement).value;
    rerender();
  });
  const statusSelect = document.getElementById('ed-status') as HTMLSelectElement | null;
  const scheduleRow = document.getElementById('ed-schedule-row');
  statusSelect?.addEventListener('change', () => {
    scheduleRow?.classList.toggle('hidden', statusSelect.value !== 'scheduled');
  });

  const commentsList = document.getElementById('admin-comments-list');
  if (commentsList) {
    const token = getAdminSession()?.token || '';
    const postTitle = (postId: string) => getDb().posts.find((p) => p.id === postId)?.title || 'অজানা প্রবন্ধ';
    const statusChip = (status: string) => {
      if (status === 'approved') return '<span class="text-[11px] font-medium text-[var(--status-success)]">অনুমোদিত</span>';
      if (status === 'rejected') return '<span class="text-[11px] font-medium text-[var(--status-error)]">স্প্যাম</span>';
      return '<span class="text-[11px] font-medium text-[var(--status-warn)]">অপেক্ষমাণ</span>';
    };
    const load = async () => {
      commentsList.innerHTML = '<p class="text-sm text-[var(--text-muted)]">লোড হচ্ছে…</p>';
      try {
        const response = await fetch('/api/comments?all=1', { headers: { Authorization: `Bearer ${token}` } });
        if (!(response.headers.get('content-type') || '').includes('application/json')) {
          commentsList.innerHTML = '<p class="text-sm text-[var(--text-secondary)]">সার্ভার রুট এখনো চালু হয়নি — লোকাল প্রিভিউতে মন্তব্য তালিকা দেখা যায় না।</p>';
          return;
        }
        const payload = (await response.json()) as {
          ok?: boolean;
          ready?: boolean;
          code?: string;
          comments?: { id: string; postId: string; authorName: string; body: string; status: string; createdAt: string }[];
        };
        if (!response.ok || !payload.ok) {
          const message =
            payload.code === 'server-not-configured'
              ? 'সার্ভার কনফিগার করা নেই — লোকাল প্রিভিউতে মন্তব্য দেখা যায় না।'
              : payload.code === 'forbidden'
                ? 'এই তালিকা দেখতে অ্যাডমিন সেশন দরকার।'
                : 'মন্তব্য লোড করা যায়নি।';
          commentsList.innerHTML = `<p class="text-sm text-[var(--text-secondary)]">${escapeHtml(message)}</p>`;
          return;
        }
        if (payload.ready === false) {
          commentsList.innerHTML = '<p class="text-sm text-[var(--text-secondary)]">মন্তব্য টেবিল এখনো তৈরি হয়নি।</p>';
          return;
        }
        const rows = payload.comments || [];
        if (!rows.length) {
          commentsList.innerHTML = '<p class="text-sm text-[var(--text-muted)]">এখনো কোনো মন্তব্য আসেনি।</p>';
          return;
        }
        commentsList.innerHTML = rows
          .map(
            (c) => `
            <article class="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] space-y-2">
              <div class="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <span class="font-medium text-[var(--text-primary)]">${escapeHtml(c.authorName)}</span>
                <span>·</span>
                <span>${escapeHtml(formatDhakaDate(c.createdAt))}</span>
                <span>·</span>
                <span class="truncate max-w-[22rem]">${escapeHtml(postTitle(c.postId))}</span>
                <span class="ms-auto">${statusChip(c.status)}</span>
              </div>
              <p class="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-line">${escapeHtml(c.body)}</p>
              <div class="flex flex-wrap gap-2 pt-1">
                <button type="button" data-comment-status="approved" data-comment-id="${escapeHtml(c.id)}" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-text)] cursor-pointer">অনুমোদন</button>
                <button type="button" data-comment-status="rejected" data-comment-id="${escapeHtml(c.id)}" class="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-strong)] cursor-pointer">স্প্যাম</button>
                <button type="button" data-comment-delete="${escapeHtml(c.id)}" class="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--status-error)] cursor-pointer">মুছুন</button>
              </div>
            </article>`,
          )
          .join('');
      } catch {
        commentsList.innerHTML = '<p class="text-sm text-[var(--text-secondary)]">নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন।</p>';
      }
    };
    commentsList.addEventListener('click', async (event) => {
      const target = event.target as HTMLElement;
      const statusBtn = target.closest<HTMLButtonElement>('[data-comment-status]');
      const deleteBtn = target.closest<HTMLButtonElement>('[data-comment-delete]');
      try {
        if (statusBtn) {
          await fetch('/api/comments', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ id: statusBtn.dataset.commentId, status: statusBtn.dataset.commentStatus }),
          });
          showToast('মন্তব্যের অবস্থা বদলানো হয়েছে।', 'success');
          await load();
        } else if (deleteBtn) {
          await fetch(`/api/comments?id=${encodeURIComponent(deleteBtn.dataset.commentDelete || '')}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          showToast('মন্তব্য মুছে ফেলা হয়েছে।', 'success');
          await load();
        }
      } catch {
        showToast('কাজটি সম্পন্ন হয়নি।', 'error');
      }
    });
    document.getElementById('admin-comments-refresh')?.addEventListener('click', () => void load());
    void load();
  }

  document.getElementById('admin-article-pillar')?.addEventListener('change', (e) => {
    articlePillarFilter = (e.target as HTMLSelectElement).value;
    rerender();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dup-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const source = getDb().posts.find((p) => p.id === btn.dataset.dupPost);
      if (!source) return;
      const copy = upsertPost({
        title: `${source.title} (কপি)`,
        summary: source.summary,
        bodyHtml: source.bodyHtml,
        pillarId: source.pillarId,
        topicId: source.topicId,
        coverImageUrl: source.coverImageUrl,
        coverAlt: source.coverAlt,
        coverCaption: source.coverCaption,
        coverCredit: source.coverCredit,
        coverLayout: source.coverLayout,
        audioUrl: source.audioUrl,
        audioTitle: source.audioTitle,
        audioDescription: source.audioDescription,
        audioDurationSeconds: source.audioDurationSeconds,
        audioFileSizeBytes: source.audioFileSizeBytes,
        audioMimeType: source.audioMimeType,
        authorName: source.authorName,
        status: 'draft',
        isFeatured: false,
        featuredOrder: null,
      });
      showToast('প্রবন্ধটি খসড়া হিসেবে কপি হয়েছে।', 'success');
      editingPostId = copy.id;
      activeTab = 'editor';
      rerender();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-pub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      togglePostPublish(btn.dataset.togglePub || '');
      void finishRemoteSave('প্রবন্ধের অবস্থা হালনাগাদ হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-feat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      togglePostFeatured(btn.dataset.toggleFeat || '');
      void finishRemoteSave('নির্বাচিত অবস্থা হালনাগাদ হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-del-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingDeletePostId = btn.dataset.delPost || null;
      rerender();
    });
  });
  document.getElementById('confirm-delete-post-no')?.addEventListener('click', () => {
    pendingDeletePostId = null;
    rerender();
  });
  document.getElementById('confirm-delete-post-yes')?.addEventListener('click', () => {
    if (pendingDeletePostId) {
      const id = pendingDeletePostId;
      deletePost(id);
      void finishRemoteSave('প্রবন্ধটি মুছে ফেলা হয়েছে।', () => { pendingDeletePostId = null; rerender(); });
    }
  });

  // Workflow: archive, trash, restore
  document.querySelectorAll<HTMLButtonElement>('[data-archive-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      archivePost(btn.dataset.archivePost || '');
      void finishRemoteSave('প্রবন্ধটি আর্কাইভে পাঠানো হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-trash-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      trashPost(btn.dataset.trashPost || '');
      void finishRemoteSave('প্রবন্ধটি ট্রাশে পাঠানো হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-restore-post]').forEach((btn) => {
    btn.addEventListener('click', () => {
      restorePost(btn.dataset.restorePost || '');
      void finishRemoteSave('প্রবন্ধটি খসড়া হিসেবে ফিরে এসেছে।', rerender);
    });
  });

  // Bulk import
  const importFile = document.getElementById('import-file') as HTMLInputElement | null;
  const importText = document.getElementById('import-text') as HTMLTextAreaElement | null;
  const applyImport = (text: string) => {
    importRawText = text;
    const { rows, error } = parseImportText(text);
    if (error) {
      importRows = null;
      showToast(error, 'error');
    } else {
      importRows = rows;
      const bad = rows.filter((row) => row.errors.length).length;
      showToast(bad ? `${toBnDigits(rows.length - bad)}টি সারি ঠিক, ${toBnDigits(bad)}টিতে ত্রুটি।` : `${toBnDigits(rows.length)}টি সারি প্রস্তুত।`, bad ? 'error' : 'success');
    }
    rerender();
  };
  importFile?.addEventListener('change', () => {
    const file = importFile.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => applyImport(String(reader.result || ''));
    reader.onerror = () => showToast('ফাইল পড়া যায়নি।', 'error');
    reader.readAsText(file);
  });
  document.getElementById('import-preview')?.addEventListener('click', () => {
    applyImport(importText?.value || '');
  });
  document.getElementById('import-clear')?.addEventListener('click', () => {
    importRows = null;
    importRawText = '';
    rerender();
  });
  document.getElementById('import-run')?.addEventListener('click', () => {
    const db = getDb();
    const rows = (importRows || []).filter((row) => row.errors.length === 0);
    if (!rows.length) {
      showToast('ইম্পোর্ট করার মতো বৈধ সারি নেই।', 'error');
      return;
    }
    let imported = 0;
    for (const row of rows) {
      const pillar = resolvePillar(row.pillar) || db.pillars[0];
      if (!pillar) break;
      const topic = resolveTopic(pillar.id, row.topic);
      upsertPost({
        title: row.title,
        slug: row.slug || undefined,
        summary: row.summary,
        bodyHtml: row.bodyHtml || `<p>${row.summary}</p>`,
        pillarId: pillar.id,
        topicId: topic?.id || '',
        coverImageUrl: row.coverImageUrl,
        coverAlt: row.title,
        authorName: row.authorName || 'সম্পাদনা ডেস্ক',
        status: row.status as Post['status'],
        tags: row.tags,
        isFeatured: false,
        featuredOrder: null,
      });
      imported += 1;
    }
    importRows = null;
    importRawText = '';
    articleFilter = 'all';
    activeTab = 'articles';
    void finishRemoteSave(`${toBnDigits(imported)}টি কনটেন্ট ইম্পোর্ট হয়েছে।`, rerender);
  });
  document.getElementById('import-template-csv')?.addEventListener('click', () => {
    downloadFile(
      'porishor-import-template.csv',
      `title,slug,summary,body,pillar,topic,author,status,tags,cover\n"নমুনা শিরোনাম","sample-post","সংক্ষিপ্ত সারাংশ","<p>প্রথম অনুচ্ছেদ</p>","সংস্কৃতি","","সম্পাদনা ডেস্ক","draft","ইতিহাস,স্থাপত্য",""\n`,
      'text/csv;charset=utf-8',
    );
    showToast('CSV টেমপ্লেট ডাউনলোড হয়েছে।', 'success');
  });
  document.getElementById('import-template-json')?.addEventListener('click', () => {
    downloadFile(
      'porishor-import-template.json',
      JSON.stringify(
        [
          {
            title: 'নমুনা শিরোনাম',
            slug: 'sample-post',
            summary: 'সংক্ষিপ্ত সারাংশ',
            body: '<p>প্রথম অনুচ্ছেদ</p>',
            pillar: 'সংস্কৃতি',
            topic: '',
            author: 'সম্পাদনা ডেস্ক',
            status: 'draft',
            tags: ['ইতিহাস', 'স্থাপত্য'],
            cover: '',
          },
        ],
        null,
        2,
      ),
      'application/json',
    );
    showToast('JSON টেমপ্লেট ডাউনলোড হয়েছে।', 'success');
  });

  // Series & audio
  document.getElementById('admin-series-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = (document.getElementById('series-title') as HTMLInputElement | null)?.value.trim() || '';
    const slugInput = (document.getElementById('series-slug') as HTMLInputElement | null)?.value.trim() || '';
    const description = (document.getElementById('series-description') as HTMLTextAreaElement | null)?.value.trim() || '';
    if (!title) {
      showToast('সিরিজের নাম দিতে হবে।', 'error');
      return;
    }
    const list = [...(getDb().settings.seriesList || [])];
    const slug = (slugInput || title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')).slice(0, 60);
    if (editingSeriesId) {
      const index = list.findIndex((item) => item.id === editingSeriesId);
      if (index >= 0) list[index] = { ...list[index], title, slug, description };
    } else {
      const item: SeriesItem = {
        id: `series-${Date.now().toString(36)}`,
        title,
        slug,
        description,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      list.push(item);
    }
    editingSeriesId = null;
    saveSeriesList(list);
    void finishRemoteSave('সিরিজ সংরক্ষিত হয়েছে।', rerender);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-series-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingSeriesId = btn.dataset.seriesEdit || null;
      rerender();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-series-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.seriesToggle || '';
      saveSeriesList((getDb().settings.seriesList || []).map((item) => (item.id === id ? { ...item, isActive: !item.isActive } : item)));
      void finishRemoteSave('সিরিজের অবস্থা হালনাগাদ হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-series-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.seriesDel || '';
      saveSeriesList((getDb().settings.seriesList || []).filter((item) => item.id !== id));
      void finishRemoteSave('সিরিজ মুছে ফেলা হয়েছে।', rerender);
    });
  });
  document.getElementById('series-cancel')?.addEventListener('click', () => {
    editingSeriesId = null;
    rerender();
  });

  // Poems & quotes
  document.getElementById('admin-poem-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const kind = ((document.getElementById('poem-kind') as HTMLSelectElement | null)?.value || 'poem') as PoemItem['kind'];
    const title = (document.getElementById('poem-title') as HTMLInputElement | null)?.value.trim() || '';
    const author = (document.getElementById('poem-author') as HTMLInputElement | null)?.value.trim() || '';
    const body = (document.getElementById('poem-body') as HTMLTextAreaElement | null)?.value.trim() || '';
    if (!body) {
      showToast('বিষয়বস্তু লিখতে হবে।', 'error');
      return;
    }
    const list = [...(getDb().settings.poems || [])];
    if (editingPoemId) {
      const index = list.findIndex((item) => item.id === editingPoemId);
      if (index >= 0) list[index] = { ...list[index], kind, title, author, body };
    } else {
      list.push({
        id: `poem-${Date.now().toString(36)}`,
        kind,
        title,
        author,
        body,
        createdAt: new Date().toISOString(),
      });
    }
    editingPoemId = null;
    savePoems(list);
    void finishRemoteSave(kind === 'quotes' ? 'মুক্তা সংরক্ষিত হয়েছে।' : 'কবিতা সংরক্ষিত হয়েছে।', rerender);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-poem-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      poemFilter = (btn.dataset.poemFilter as typeof poemFilter) || 'all';
      rerender();
    });
  });
  document.getElementById('poem-search')?.addEventListener('input', (event) => {
    poemSearch = (event.target as HTMLInputElement).value;
    rerender();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-poem-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingPoemId = btn.dataset.poemEdit || null;
      rerender();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-poem-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.poemDel || '';
      savePoems((getDb().settings.poems || []).filter((item) => item.id !== id));
      void finishRemoteSave('মুছে ফেলা হয়েছে।', rerender);
    });
  });
  document.getElementById('poem-cancel')?.addEventListener('click', () => {
    editingPoemId = null;
    rerender();
  });

  // Calendar
  const shiftMonth = (delta: number) => {
    const [year, month] = calendarMonth.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1 + delta, 1));
    calendarMonth = next.toISOString().slice(0, 7);
    calendarSelectedDay = null;
    rerender();
  };
  document.getElementById('cal-prev')?.addEventListener('click', () => shiftMonth(-1));
  document.getElementById('cal-next')?.addEventListener('click', () => shiftMonth(1));
  document.getElementById('cal-today')?.addEventListener('click', () => {
    calendarMonth = new Date().toISOString().slice(0, 7);
    calendarSelectedDay = null;
    rerender();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-cal-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const day = btn.dataset.calDay || null;
      calendarSelectedDay = calendarSelectedDay === day ? null : day;
      rerender();
    });
  });

  // Analytics
  document.querySelectorAll<HTMLButtonElement>('[data-analytics-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      analyticsDays = Number(btn.dataset.analyticsDays) === 30 ? 30 : 7;
      rerender();
    });
  });

  // Editor events
  const edPillar = document.getElementById('ed-pillar') as HTMLSelectElement | null;
  edPillar?.addEventListener('change', () => {
    if (!edTopic) return;
    const topics = getDb().topics.filter((t) => t.pillarId === edPillar.value);
    edTopic.innerHTML = topics
      .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.nameBn)}</option>`)
      .join('');
  });

  const edCoverPick = document.getElementById('ed-cover-pick') as HTMLSelectElement | null;
  const edCoverAlt = document.getElementById('ed-cover-alt') as HTMLInputElement | null;
  const updateCoverThumb = () => {
    const wrap = document.getElementById('ed-cover-thumb');
    const img = document.getElementById('ed-cover-thumb-img') as HTMLImageElement | null;
    const src = (document.getElementById('ed-cover-url') as HTMLInputElement | null)?.value || '';
    if (!wrap || !img) return;
    wrap.classList.toggle('hidden', !src);
    if (src) img.src = src;
  };

  edCoverPick?.addEventListener('change', () => {
    if (edCoverUrl) edCoverUrl.value = edCoverPick.value;
    const opt = edCoverPick.selectedOptions[0];
    if (edCoverAlt && opt?.dataset.alt && !edCoverAlt.value.trim()) {
      edCoverAlt.value = opt.dataset.alt;
    }
    updateCoverThumb();
  });
  updateCoverThumb();

  document.getElementById('ed-cover-file')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const processed = await processImageUpload(file);
      const alt = edCoverAlt?.value.trim() || file.name.replace(/\.[^.]+$/, '');
      const saved = addMediaItem({
        dataUrl: processed.dataUrl,
        altText: alt,
        mimeType: processed.mimeType,
        width: processed.width,
        height: processed.height,
        sizeBytes: processed.sizeBytes,
      });
      await flushRemoteWrites();
      if (edCoverUrl) edCoverUrl.value = saved.dataUrl;
      if (edCoverAlt && !edCoverAlt.value.trim()) edCoverAlt.value = saved.altText;
      updateCoverThumb();
      const pick = document.getElementById('ed-cover-pick') as HTMLSelectElement | null;
      if (pick && ![...pick.options].some((option) => option.value === saved.dataUrl)) {
        const option = document.createElement('option');
        option.value = saved.dataUrl;
        option.dataset.alt = saved.altText;
        option.textContent = saved.altText.slice(0, 48);
        pick.appendChild(option);
        pick.value = saved.dataUrl;
      }
      showToast('ছবি EXIF-মুক্ত WebP আকারে যুক্ত হয়েছে।', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  });


  const audioFile = document.getElementById('ed-audio-file') as HTMLInputElement | null;
  audioFile?.addEventListener('change', async () => {
    const file = audioFile.files?.[0]; if (!file) return;
    const idInput = document.getElementById('ed-id') as HTMLInputElement;
    const status = document.getElementById('ed-audio-status');
    try {
      if (status) status.textContent = 'অডিও আপলোড হচ্ছে…';
      if (!idInput.value) idInput.value = crypto.randomUUID();
      const progressWrap = document.getElementById('ed-audio-progress-wrap');
      const progressBar = document.getElementById('ed-audio-progress-bar');
      const progressText = document.getElementById('ed-audio-progress-text');
      progressWrap?.classList.remove('hidden');
      const uploaded = await uploadPodcastAudio(file, idInput.value, (percent) => {
        if (progressBar) progressBar.style.width = `${percent}%`;
        if (progressText) progressText.textContent = `${toBnDigits(percent)}%`;
      });
      progressWrap?.classList.add('hidden');
      (document.getElementById('ed-audio-url') as HTMLInputElement).value = uploaded.url;
      const title = document.getElementById('ed-audio-title') as HTMLInputElement;
      if (!title.value.trim()) title.value = file.name.replace(/\.[^.]+$/, '');
      const audio = document.createElement('audio'); audio.preload = 'metadata'; audio.src = URL.createObjectURL(file);
      audio.onloadedmetadata = () => { (document.getElementById('ed-audio-duration') as HTMLInputElement).value = String(Math.round(audio.duration)); URL.revokeObjectURL(audio.src); };
      const audioPreview = document.getElementById('ed-audio-preview') as HTMLAudioElement | null;
      if (audioPreview) {
        audioPreview.src = uploaded.url;
        audioPreview.classList.remove('hidden');
      }
      if (status) status.textContent = 'অডিও আপলোড হয়েছে। এবার প্রবন্ধ সংরক্ষণ করুন।';
      showToast('অডিও আপলোড সম্পন্ন।', 'success');
    } catch (err) { if (status) status.textContent = err instanceof Error ? err.message : 'আপলোড ব্যর্থ'; showToast(err instanceof Error ? err.message : 'আপলোড ব্যর্থ', 'error'); }
  });

  const edBody = document.getElementById('ed-body') as HTMLTextAreaElement | null;

  const edTitle = document.getElementById('ed-title') as HTMLInputElement | null;
  const edSummary = document.getElementById('ed-summary') as HTMLTextAreaElement | null;
  const edSlug = document.getElementById('ed-slug') as HTMLInputElement | null;
  const edCoverUrl = document.getElementById('ed-cover-url') as HTMLInputElement | null;
  const edTopic = document.getElementById('ed-topic') as HTMLSelectElement | null;
  const edWordCount = document.getElementById('ed-word-count');
  const edCharCount = document.getElementById('ed-char-count');
  const edReadingTime = document.getElementById('ed-reading-time');
  const edAutosave = document.getElementById('ed-autosave');
  const edChecklist = document.getElementById('ed-checklist');
  const edSeoUrl = document.getElementById('ed-seo-url');
  const edSeoTitle = document.getElementById('ed-seo-title');
  const edSeoDesc = document.getElementById('ed-seo-desc');
  const edSeoImage = document.getElementById('ed-seo-image');
  const edSeoOgTitle = document.getElementById('ed-seo-og-title');
  const edSeoOgDesc = document.getElementById('ed-seo-og-desc');
  const edPreviewBox = document.getElementById('ed-preview-box');
  const edLivePreview = document.getElementById('ed-live-preview');
  const edHistoryList = document.getElementById('ed-history-list');
  const editorId = (document.getElementById('ed-id') as HTMLInputElement | null)?.value || 'new';

  const draftKey = `porishor_editor_draft_${editorId}`;
  const historyKey = `porishor_editor_history_${editorId}`;

  const collectDraft = () => ({
    title: edTitle?.value || '',
    summary: edSummary?.value || '',
    slug: edSlug?.value || '',
    bodyHtml: edBody?.value || '',
    savedAt: new Date().toISOString(),
  });

  const renderLivePreview = () => {
    if (!edLivePreview) return;
    const html = sanitizeArticleHtml(edBody?.value || '').trim();
    edLivePreview.innerHTML = html || '<p class="text-sm text-[var(--text-muted)]">লেখা শুরু করুন — প্রিভিউ এখানে দেখা যাবে।</p>';
    edLivePreview.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
    });
  };

  const renderStats = () => {
    renderLivePreview();
    const body = edBody?.value || '';
    const { wordCount, readingMinutes } = calculateReadingStats(body);
    if (edWordCount) edWordCount.textContent = `${toBnDigits(wordCount)} শব্দ`;
    if (edCharCount) edCharCount.textContent = `${toBnDigits(body.length)} অক্ষর`;
    if (edReadingTime) edReadingTime.textContent = `${toBnDigits(readingMinutes)} মিনিট পাঠ`;

    if (edChecklist) {
      const checks = [
        { ok: Boolean(edTitle?.value.trim()), label: 'শিরোনাম' },
        { ok: Boolean(edSummary?.value.trim()), label: 'সারসংক্ষেপ' },
        { ok: Boolean(edTopic?.value), label: 'বিষয়' },
        { ok: Boolean(edCoverUrl?.value), label: 'প্রচ্ছদ' },
      ];
      edChecklist.innerHTML = checks
        .map(
          (check) => `<span class="inline-flex items-center gap-1 ${check.ok ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'}">
            ${check.ok ? icons.check('w-3 h-3') : icons.info('w-3 h-3')}<span>${check.label}</span>
          </span>`,
        )
        .join('');
    }

    const slug = edSlug?.value.trim() || 'slug';
    if (edSeoUrl) edSeoUrl.textContent = `porishor.vercel.app/post/${slug}`;
    const titleText = edTitle?.value.trim() || 'শিরোনাম এখানে দেখাবে';
    if (edSeoTitle) edSeoTitle.textContent = titleText;
    if (edSeoOgTitle) edSeoOgTitle.textContent = titleText;
    const summaryText = edSummary?.value.trim() || 'সারসংক্ষেপ এখানে দেখাবে।';
    if (edSeoDesc) edSeoDesc.textContent = summaryText;
    if (edSeoOgDesc) edSeoOgDesc.textContent = summaryText;
    if (edSeoImage) {
      const cover = edCoverUrl?.value || '';
      edSeoImage.innerHTML = cover
        ? `<img src="${escapeHtml(cover)}" alt="" class="h-28 w-full object-cover" />`
        : 'প্রচ্ছদ ছবি';
    }
  };

  const renderHistory = () => {
    if (!edHistoryList) return;
    let entries: { savedAt: string; title: string; bodyHtml: string }[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(historyKey) || '[]');
      entries = Array.isArray(parsed) ? parsed : [];
    } catch {}
    edHistoryList.innerHTML =
      entries.length === 0
        ? '<li class="text-xs text-[var(--text-muted)]">এখনো কোনো সংরক্ষিত সংস্করণ নেই।</li>'
        : entries
            .map(
              (entry, index) => `
        <li class="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] px-3 py-2">
          <div class="min-w-0">
            <p class="text-sm truncate">${escapeHtml(entry.title || 'শিরোনামহীন')}</p>
            <p class="text-[11px] text-[var(--text-muted)]">${escapeHtml(formatDhakaDate(entry.savedAt, true))}</p>
          </div>
          <button type="button" data-restore-version="${index}" class="shrink-0 text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer">পুনরুদ্ধার</button>
        </li>`,
            )
            .join('');
  };

  const pushHistory = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(historyKey) || '[]');
      const entries = Array.isArray(parsed) ? parsed : [];
      localStorage.setItem(historyKey, JSON.stringify([collectDraft(), ...entries].slice(0, 5)));
    } catch {}
  };

  let autosaveTimer: number | undefined;
  const scheduleAutosave = () => {
    renderStats();
    if (edAutosave) edAutosave.textContent = 'সংরক্ষণ হচ্ছে…';
    window.clearTimeout(autosaveTimer);
    autosaveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(collectDraft()));
        if (edAutosave) edAutosave.textContent = `সর্বশেষ সংরক্ষণ: ${new Intl.DateTimeFormat('bn-BD', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date())}`;
      } catch {
        if (edAutosave) edAutosave.textContent = 'স্বয়ংক্রিয় সংরক্ষণ ব্যর্থ';
      }
    }, 900);
  };

  const restoreDraft = () => {
    let draft: { title?: string; summary?: string; slug?: string; bodyHtml?: string; savedAt?: string } | null = null;
    try {
      draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
    } catch {
      draft = null;
    }
    if (!draft?.savedAt) return;
    const existingUpdatedAt = (document.getElementById('ed-id') as HTMLInputElement | null)?.value
      ? getDb().posts.find((post) => post.id === (document.getElementById('ed-id') as HTMLInputElement).value)?.updatedAt
      : undefined;
    // An older draft must never overwrite what the database already holds.
    if (existingUpdatedAt && new Date(draft.savedAt).getTime() <= new Date(existingUpdatedAt).getTime()) return;
    const hasContent = Boolean(draft.bodyHtml?.trim() && draft.bodyHtml !== '<p>আপনার প্রবন্ধ এখানে লিখুন...</p>');
    if (!hasContent) return;
    if (edTitle) edTitle.value = draft.title || edTitle.value;
    if (edSummary) edSummary.value = draft.summary || edSummary.value;
    if (edSlug && draft.slug) edSlug.value = draft.slug;
    if (edBody && draft.bodyHtml) edBody.value = draft.bodyHtml;
    renderStats();
    if (edAutosave) edAutosave.textContent = 'সংরক্ষিত খসড়া পুনরুদ্ধার করা হয়েছে';
    showToast('অসম্পূর্ণ খসড়াটি পুনরুদ্ধার করা হয়েছে।', 'success');
  };

  [edTitle, edSummary, edSlug].forEach((field) => field?.addEventListener('input', scheduleAutosave));
  edBody?.addEventListener('input', scheduleAutosave);
  edBody?.addEventListener('paste', () => window.setTimeout(scheduleAutosave, 0));
  renderStats();
  restoreDraft();

  const showPanel = (mode: string) => {
    document.querySelectorAll<HTMLButtonElement>('[data-ed-mode]').forEach((btn) => {
      const on = btn.dataset.edMode === mode;
      btn.classList.toggle('bg-[var(--accent-soft)]', on);
      btn.classList.toggle('text-[var(--accent-text)]', on);
      btn.classList.toggle('text-[var(--text-secondary)]', !on);
    });
    document.getElementById('ed-panel-seo')?.classList.toggle('hidden', mode !== 'seo');
    document.getElementById('ed-panel-history')?.classList.toggle('hidden', mode !== 'history');
    const wantsPreview = mode === 'preview';
    if (edPreviewBox) {
      if (wantsPreview) edPreviewBox.innerHTML = sanitizeArticleHtml(edBody?.value || '');
      edPreviewBox.classList.toggle('hidden', !wantsPreview);
    }
    if (edBody) edBody.classList.toggle('hidden', mode === 'preview' || mode === 'seo' || mode === 'history');
    if (mode === 'seo') renderStats();
    if (mode === 'history') renderHistory();
  };

  document.querySelectorAll<HTMLButtonElement>('[data-ed-mode]').forEach((btn) => {
    btn.addEventListener('click', () => showPanel(btn.dataset.edMode || 'edit'));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-restore-version]').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        const entries = JSON.parse(localStorage.getItem(historyKey) || '[]');
        const entry = Array.isArray(entries) ? entries[Number(btn.dataset.restoreVersion)] : null;
        if (!entry) return;
        if (edTitle) edTitle.value = entry.title || '';
        if (edBody) edBody.value = entry.bodyHtml || '';
        scheduleAutosave();
        showPanel('edit');
        showToast('সংস্করণটি সম্পাদকীয় খসড়ায় ফিরিয়ে আনা হয়েছে।', 'success');
      } catch {}
    });
  });


  const insertAtCursor = (before: string, after: string, placeholder = 'লেখা লিখুন') => {
    if (!edBody) return;
    const start = edBody.selectionStart;
    const end = edBody.selectionEnd;
    const sel = edBody.value.slice(start, end) || placeholder;
    const next = edBody.value.slice(0, start) + before + sel + after + edBody.value.slice(end);
    edBody.value = next;
    edBody.focus();
    const caret = start + before.length + sel.length;
    edBody.setSelectionRange(caret, caret);
    // Toolbar edits are invisible to listeners unless the field announces them.
    edBody.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const wrapSelection = (before: string, after: string) => insertAtCursor(before, after);

  document.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.fmt;
      if (fmt === 'h1') wrapSelection('\n<h1>', '</h1>\n');
      else if (fmt === 'h2') wrapSelection('\n<h2>', '</h2>\n');
      else if (fmt === 'h3') wrapSelection('\n<h3>', '</h3>\n');
      else if (fmt === 'h4') wrapSelection('\n<h4>', '</h4>\n');
      else if (fmt === 'p') wrapSelection('\n<p>', '</p>\n');
      else if (fmt === 'strong') wrapSelection('<strong>', '</strong>');
      else if (fmt === 'em') wrapSelection('<em>', '</em>');
      else if (fmt === 'u') wrapSelection('<u>', '</u>');
      else if (fmt === 'del') wrapSelection('<del>', '</del>');
      else if (fmt === 'quote') wrapSelection('\n<blockquote>', '</blockquote>\n');
      else if (fmt === 'callout') wrapSelection('\n<div class="callout"><p>', '</p></div>\n');
      else if (fmt === 'ul') wrapSelection('\n<ul>\n  <li>', '</li>\n</ul>\n');
      else if (fmt === 'ol') wrapSelection('\n<ol>\n  <li>', '</li>\n</ol>\n');
      else if (fmt === 'link') wrapSelection('<a href="https://">', '</a>');
      else if (fmt === 'table') wrapSelection('\n<table>\n  <thead><tr><th>শিরোনাম</th><th>মান</th></tr></thead>\n  <tbody><tr><td>', '</td><td>—</td></tr></tbody>\n</table>\n');
      else if (fmt === 'footnote') wrapSelection('<sup id="fnref-1"><a href="#fn-1">[১]</a></sup>', '');
      else if (fmt === 'highlight') wrapSelection('<mark>', '</mark>');
      else if (fmt === 'br') insertAtCursor('<br />', '', '');
      else if (fmt === 'emoji') {
        document.getElementById('ed-emoji-palette')?.classList.toggle('hidden');
        document.getElementById('ed-emoji-palette')?.classList.toggle('flex');
        return;
      }
      renderStats();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      insertAtCursor(btn.dataset.emoji || '', '', btn.dataset.emoji || '');
      document.getElementById('ed-emoji-palette')?.classList.add('hidden');
      document.getElementById('ed-emoji-palette')?.classList.remove('flex');
    });
  });

  document.getElementById('ed-clean-html')?.addEventListener('click', () => {
    if (!edBody) return;
    edBody.value = cleanPastedHtml(edBody.value);
    showToast('HTML পরিষ্কার ও নিরাপদ করা হয়েছে।', 'success');
  });

  document.getElementById('admin-post-editor')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = (document.getElementById('ed-title') as HTMLInputElement).value.trim();
    const summary = (document.getElementById('ed-summary') as HTMLTextAreaElement).value.trim();
    const bodyHtml = (document.getElementById('ed-body') as HTMLTextAreaElement).value;
    if (!title || !summary || !bodyHtml.trim()) {
      showToast('শিরোনাম, সারসংক্ষেপ এবং মূল লেখা আবশ্যক।', 'error');
      return;
    }
    const status = (document.getElementById('ed-status') as HTMLSelectElement).value as Post['status'];
    const scheduledAt = fromDhakaInputValue((document.getElementById('ed-scheduled-at') as HTMLInputElement | null)?.value || '');
    if (status === 'scheduled' && !scheduledAt) {
      showToast('নির্ধারিত প্রকাশের জন্য তারিখ ও সময় দিন।', 'error');
      return;
    }
    const saved = upsertPost({
      id: (document.getElementById('ed-id') as HTMLInputElement).value || undefined,
      title,
      slug: (document.getElementById('ed-slug') as HTMLInputElement).value,
      summary,
      bodyHtml,
      pillarId: (document.getElementById('ed-pillar') as HTMLSelectElement).value,
      topicId: (document.getElementById('ed-topic') as HTMLSelectElement).value,
      coverImageUrl: (document.getElementById('ed-cover-url') as HTMLInputElement).value,
      coverAlt: (document.getElementById('ed-cover-alt') as HTMLInputElement).value,
      coverCaption: (document.getElementById('ed-cover-caption') as HTMLInputElement).value,
      coverCredit: (document.getElementById('ed-cover-credit') as HTMLInputElement).value,
      coverLayout: ((document.getElementById('ed-cover-layout') as HTMLSelectElement).value === 'column' ? 'column' : 'full'),
      audioUrl: (document.getElementById('ed-audio-url') as HTMLInputElement).value,
      audioTitle: (document.getElementById('ed-audio-title') as HTMLInputElement).value,
      audioDescription: (document.getElementById('ed-audio-description') as HTMLTextAreaElement).value,
      audioDurationSeconds: Number((document.getElementById('ed-audio-duration') as HTMLInputElement).value) || 0,
      audioFileSizeBytes: (document.getElementById('ed-audio-file') as HTMLInputElement).files?.[0]?.size,
      audioMimeType: (document.getElementById('ed-audio-file') as HTMLInputElement).files?.[0]?.type,
      authorName: (document.getElementById('ed-author') as HTMLInputElement).value,
      tags: ((document.getElementById('ed-tags') as HTMLInputElement | null)?.value || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      status,
      scheduledAt: status === 'scheduled' ? scheduledAt : null,
      isFeatured: (document.getElementById('ed-featured') as HTMLInputElement).checked,
      featuredOrder: Number((document.getElementById('ed-featured-order') as HTMLInputElement).value) || 1,
    });
    const statusMessage: Record<Post['status'], string> = {
      published: 'প্রবন্ধ প্রকাশিত ও সংরক্ষিত হয়েছে।',
      draft: 'খসড়া সংরক্ষিত হয়েছে।',
      pending: 'প্রবন্ধ পর্যালোচনার জন্য জমা হয়েছে।',
      scheduled: 'নির্ধারিত সময়ে প্রকাশের জন্য সংরক্ষিত হয়েছে।',
      archived: 'প্রবন্ধ আর্কাইভে পাঠানো হয়েছে।',
    };
    const message = statusMessage[saved.status];
    void finishRemoteSave(message, () => {
      editingPostId = null;
      activeTab = 'articles';
      rerender();
    }, rerender);
  });

  // Dashboard: trend span, quick ideas
  document.querySelectorAll<HTMLButtonElement>('[data-trend-days]').forEach((btn) => {
    btn.addEventListener('click', () => {
      overviewTrendDays = btn.dataset.trendDays === '30' ? 30 : 7;
      rerender();
    });
  });

  document.getElementById('quick-idea-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const titleInput = document.getElementById('quick-idea-title') as HTMLInputElement | null;
    const noteInput = document.getElementById('quick-idea-note') as HTMLTextAreaElement | null;
    const title = (titleInput?.value || '').trim();
    if (!title) return;
    writeQuickIdeas([
      { id: `idea-${Date.now()}`, title, note: (noteInput?.value || '').trim(), createdAt: new Date().toISOString() },
      ...readQuickIdeas(),
    ]);
    showToast('আইডিয়া সংরক্ষিত হয়েছে।', 'success');
    rerender();
  });

  document.getElementById('checklist-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('checklist-input') as HTMLInputElement | null;
    const text = input?.value.trim() || '';
    if (!text) return;
    writeChecklist([
      ...readChecklist(),
      { id: `task-${Date.now().toString(36)}`, text, done: false, createdAt: new Date().toISOString() },
    ]);
    showToast('চেকলিস্টে যোগ হয়েছে।', 'success');
    rerender();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-checklist-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.checklistToggle;
      writeChecklist(readChecklist().map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
      rerender();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-checklist-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      writeChecklist(readChecklist().filter((item) => item.id !== btn.dataset.checklistDel));
      showToast('চেকলিস্ট থেকে সরানো হয়েছে।', 'success');
      rerender();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-drop-idea]').forEach((btn) => {
    btn.addEventListener('click', () => {
      writeQuickIdeas(readQuickIdeas().filter((idea) => idea.id !== btn.dataset.dropIdea));
      rerender();
    });
  });

  // Taxonomy events
  document.querySelectorAll<HTMLButtonElement>('[data-save-pillar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.savePillar || '';
      const nameBn = (document.querySelector(`[data-pillar-bn="${id}"]`) as HTMLInputElement)?.value || '';
      const nameEn = (document.querySelector(`[data-pillar-en="${id}"]`) as HTMLInputElement)?.value || '';
      const isActive = (document.querySelector(`[data-pillar-active="${id}"]`) as HTMLInputElement)?.checked ?? true;
      updatePillar(id, { nameBn, nameEn, isActive });
      void finishRemoteSave('স্তম্ভ হালনাগাদ হয়েছে।', rerender);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-tax-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      taxonomyPreset = (btn.dataset.taxPreset as 'pillars' | 'topics') || 'pillars';
      rerender();
    });
  });

  document.getElementById('add-pillar-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameBn = (document.getElementById('new-pillar-bn') as HTMLInputElement).value.trim();
    const nameEn = (document.getElementById('new-pillar-en') as HTMLInputElement).value.trim();
    const description = (document.getElementById('new-pillar-desc') as HTMLInputElement).value.trim();
    if (!nameBn || !nameEn) {
      showToast('বাংলা ও ইংরেজি নাম দুটোই দিতে হবে।', 'error');
      return;
    }
    addPillar({ nameBn, nameEn, description });
    void finishRemoteSave('নতুন ক্যাটাগরি যুক্ত হয়েছে।', rerender);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-del-pillar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const result = deletePillar(btn.dataset.delPillar || '');
      if (!result.ok) {
        showToast(result.reason || 'ক্যাটাগরি মোছা যায়নি।', 'error');
        return;
      }
      void finishRemoteSave('ক্যাটাগরি মুছে ফেলা হয়েছে।', rerender);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-del-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const result = deleteTopic(btn.dataset.delTopic || '');
      if (!result.ok) {
        showToast(result.reason || 'ট্যাগ মোছা যায়নি।', 'error');
        return;
      }
      void finishRemoteSave('ট্যাগ মুছে ফেলা হয়েছে।', rerender);
    });
  });

  document.getElementById('tax-pillar-filter')?.addEventListener('change', (e) => {
    taxonomyPillarFilter = (e.target as HTMLSelectElement).value;
    rerender();
  });
  document.getElementById('tax-topic-search')?.addEventListener('input', (e) => {
    taxonomySearch = (e.target as HTMLInputElement).value;
    rerender();
  });

  document.getElementById('add-topic-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const pillarId = (document.getElementById('new-topic-pillar') as HTMLSelectElement).value;
    const nameBn = (document.getElementById('new-topic-bn') as HTMLInputElement).value.trim();
    const nameEn = (document.getElementById('new-topic-en') as HTMLInputElement).value.trim();
    if (!nameBn || !nameEn) return;
    addTopic({ pillarId, nameBn, nameEn, description: '' });
    void finishRemoteSave('নতুন বিষয় যুক্ত হয়েছে।', rerender);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-save-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.saveTopic || '';
      const nameBn = (document.querySelector(`[data-topic-bn="${id}"]`) as HTMLInputElement)?.value || '';
      const isActive = (document.querySelector(`[data-topic-active="${id}"]`) as HTMLInputElement)?.checked ?? true;
      updateTopic(id, { nameBn, isActive });
      void finishRemoteSave('বিষয় হালনাগাদ হয়েছে।', rerender);
    });
  });

  // Media events
  document.getElementById('media-upload-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = (document.getElementById('media-file-input') as HTMLInputElement).files?.[0];
    const alt = (document.getElementById('media-alt-input') as HTMLInputElement).value.trim();
    if (!file || alt.length < 3) {
      showToast('ছবি ও ন্যূনতম ৩ অক্ষরের অল্ট টেক্সট দিন।', 'error');
      return;
    }
    try {
      const processed = await processImageUpload(file);
      addMediaItem({ ...processed, altText: alt });
      await flushRemoteWrites();
      showToast('ছবি সফলভাবে আপলোড হয়েছে।', 'success');
      rerender();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-save-media]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.saveMedia || '';
      const alt = (document.querySelector(`[data-media-alt="${id}"]`) as HTMLInputElement)?.value || '';
      if (alt.trim().length < 3) {
        showToast('অল্ট টেক্সট ন্যূনতম ৩ অক্ষরের হতে হবে।', 'error');
        return;
      }
      updateMediaAlt(id, alt);
      await finishRemoteSave('অল্ট টেক্সট সংরক্ষিত হয়েছে।', () => undefined);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-copy-media]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = getDb().media.find((media) => media.id === btn.dataset.copyMedia);
      if (!item) return;
      try {
        await navigator.clipboard.writeText(item.dataUrl);
        showToast('ছবির URL কপি হয়েছে।', 'success');
      } catch {
        showToast('কপি করা যায়নি — ব্রাউজার অনুমতি দেয়নি।', 'error');
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-del-media]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      deleteMediaItem(btn.dataset.delMedia || '');
      await finishRemoteSave('মিডিয়া মুছে ফেলা হয়েছে।', rerender);
    });
  });

  // Authors events
  document.getElementById('author-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = (document.getElementById('author-name') as HTMLInputElement).value.trim();
    if (!name) {
      showToast('লেখকের নাম আবশ্যক।', 'error');
      return;
    }
    upsertAuthor({
      id: (document.getElementById('author-id') as HTMLInputElement).value || undefined,
      name,
      role: (document.getElementById('author-role') as HTMLSelectElement).value as Author['role'],
      bio: (document.getElementById('author-bio') as HTMLTextAreaElement).value,
      photoUrl: (document.getElementById('author-photo') as HTMLInputElement).value,
      twitter: (document.getElementById('author-twitter') as HTMLInputElement).value,
      facebook: (document.getElementById('author-facebook') as HTMLInputElement).value,
      website: (document.getElementById('author-website') as HTMLInputElement).value,
      isActive: (document.getElementById('author-active') as HTMLInputElement).checked,
    });
    editingAuthorId = null;
    await finishRemoteSave('লেখকের তথ্য সংরক্ষিত হয়েছে।', rerender);
  });
  document.getElementById('author-cancel')?.addEventListener('click', () => {
    editingAuthorId = null;
    rerender();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-edit-author]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingAuthorId = btn.dataset.editAuthor || null;
      rerender();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-del-author]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const author = getDb().authors.find((item) => item.id === btn.dataset.delAuthor);
      if (!author) return;
      if (!window.confirm(`"${author.name}" কে মুছে ফেলবেন?`)) return;
      deleteAuthor(author.id);
      await finishRemoteSave('লেখক মুছে ফেলা হয়েছে।', rerender);
    });
  });

  // Messages events
  document.querySelectorAll<HTMLButtonElement>('[data-msg-read]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      markMessageRead(btn.dataset.msgRead || '', btn.dataset.readNext === '1');
      await finishRemoteSave('বার্তার অবস্থা হালনাগাদ হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-msg-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      deleteMessage(btn.dataset.msgDel || '');
      await finishRemoteSave('বার্তা মুছে ফেলা হয়েছে।', rerender);
    });
  });

  // Site CMS: brand/header, hero, homepage sections, footer and announcement
  const byId = <T extends HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;
  const readLinkRow = (row: HTMLElement): NavLink => ({
    label: row.querySelector<HTMLInputElement>('[data-field="label"]')?.value.trim() || '',
    href: row.querySelector<HTMLInputElement>('[data-field="href"]')?.value.trim() || '',
    openInNewTab: Boolean(row.querySelector<HTMLInputElement>('[data-field="openInNewTab"]')?.checked),
    hideOnTablet: Boolean(row.querySelector<HTMLInputElement>('[data-field="hideOnTablet"]')?.checked),
  });

  const readNavRows = (): NavLink[] => {
    const container = byId('site-nav-rows');
    if (!container) return [];
    return Array.from(container.querySelectorAll<HTMLElement>('[data-nav-row]')).map((row) => {
      const link = readLinkRow(row);
      const children = Array.from(row.querySelectorAll<HTMLElement>('[data-nav-child]')).map((child) => ({
        label: child.querySelector<HTMLInputElement>('[data-field="child-label"]')?.value.trim() || '',
        href: child.querySelector<HTMLInputElement>('[data-field="child-href"]')?.value.trim() || '',
        openInNewTab: Boolean(child.querySelector<HTMLInputElement>('[data-field="child-newtab"]')?.checked),
      }));
      if (children.length > 0) link.children = children;
      return link;
    });
  };

  const readPlainLinks = (containerId: string): NavLink[] => {
    const container = byId(containerId);
    if (!container) return [];
    return Array.from(container.querySelectorAll<HTMLElement>('[data-link-row]')).map(readLinkRow);
  };

  const readSocialRows = (): SocialLink[] => {
    const container = byId('site-social-rows');
    if (!container) return [];
    return Array.from(container.querySelectorAll<HTMLElement>('[data-social-row]')).map((row, index) => ({
      id: row.dataset.socialId || `social-${Date.now()}-${index}`,
      platform: (row.querySelector<HTMLSelectElement>('[data-field="platform"]')?.value || 'website') as SocialPlatform,
      url: row.querySelector<HTMLInputElement>('[data-field="url"]')?.value.trim() || '',
      enabled: Boolean(row.querySelector<HTMLInputElement>('[data-field="enabled"]')?.checked),
    }));
  };

  const readColumnRows = (): FooterColumn[] => {
    const container = byId('site-column-rows');
    if (!container) return [];
    return Array.from(container.querySelectorAll<HTMLElement>('[data-col-row]')).map((row, index) => ({
      id: row.dataset.colId || `col-${Date.now()}-${index}`,
      title: row.querySelector<HTMLInputElement>('[data-field="col-title"]')?.value.trim() || '',
      links: Array.from(row.querySelectorAll<HTMLElement>('[data-link-row]')).map(readLinkRow),
    }));
  };

  const readSectionRows = (): HomeSectionConfig[] => {
    const container = byId('site-section-rows');
    if (!container) return [];
    return Array.from(container.querySelectorAll<HTMLElement>('[data-section-row]')).map((row) => ({
      id: (row.getAttribute('data-section-id') || 'hero') as HomeSectionConfig['id'],
      visible: Boolean(row.querySelector<HTMLInputElement>('[data-field="visible"]')?.checked),
      title: row.querySelector<HTMLInputElement>('[data-field="title"]')?.value.trim() || '',
      subtitle: row.querySelector<HTMLInputElement>('[data-field="subtitle"]')?.value.trim() || '',
    }));
  };

  const paintNav = (list: NavLink[]) => {
    const container = byId('site-nav-rows');
    if (container) container.innerHTML = renderNavRows(list);
  };
  const paintSocial = (list: SocialLink[]) => {
    const container = byId('site-social-rows');
    if (container) container.innerHTML = renderSocialRows(list);
  };
  const paintColumns = (list: FooterColumn[]) => {
    const container = byId('site-column-rows');
    if (container) container.innerHTML = renderColumnRows(list);
  };
  const paintSections = (list: HomeSectionConfig[]) => {
    const container = byId('site-section-rows');
    if (container) container.innerHTML = renderSectionRows(list);
  };

  const move = <T,>(list: T[], index: number, delta: number): void => {
    const next = index + delta;
    if (next < 0 || next >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(next, 0, item);
  };

  document.getElementById('site-nav-add')?.addEventListener('click', () => {
    const list = readNavRows();
    list.push({ label: '', href: '/' });
    paintNav(list);
  });

  document.getElementById('site-social-add')?.addEventListener('click', () => {
    const list = readSocialRows();
    list.push({ id: `social-${Date.now()}`, platform: 'facebook', url: '', enabled: true });
    paintSocial(list);
  });

  document.getElementById('site-col-add')?.addEventListener('click', () => {
    const list = readColumnRows();
    list.push({ id: `col-${Date.now()}`, title: '', links: [] });
    paintColumns(list);
  });

  document.getElementById('site-footer-add')?.addEventListener('click', () => {
    const container = byId('site-footer-rows');
    if (!container) return;
    const list = readPlainLinks('site-footer-rows');
    list.push({ label: '', href: '/' });
    container.innerHTML = renderLinkRows(list, 'footer');
  });

  document.getElementById('site-form')?.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;

    const navMove = target.closest<HTMLButtonElement>('[data-nav-move]');
    const navRemove = target.closest<HTMLButtonElement>('[data-nav-remove]');
    const childAdd = target.closest<HTMLButtonElement>('[data-nav-child-add]');
    const childRemove = target.closest<HTMLButtonElement>('[data-child-remove]');
    if (navMove || navRemove || childAdd || childRemove) {
      const list = readNavRows();
      const index = Number((navMove || navRemove || childAdd || childRemove)!.dataset.index);
      if (!Number.isNaN(index)) {
        if (navRemove) list.splice(index, 1);
        else if (navMove) move(list, index, Number(navMove.dataset.navMove));
        else if (childAdd) {
          const link = list[index];
          if (link) link.children = [...(link.children || []), { label: '', href: '/' }];
        } else if (childRemove) {
          const childIndex = Number(childRemove.dataset.childIndex);
          list[index]?.children?.splice(childIndex, 1);
        }
        paintNav(list);
      }
      return;
    }

    const socialMove = target.closest<HTMLButtonElement>('[data-social-move]');
    const socialRemove = target.closest<HTMLButtonElement>('[data-social-remove]');
    if (socialMove || socialRemove) {
      const list = readSocialRows();
      const index = Number((socialMove || socialRemove)!.dataset.index);
      if (!Number.isNaN(index)) {
        if (socialRemove) list.splice(index, 1);
        else if (socialMove) move(list, index, Number(socialMove.dataset.socialMove));
        paintSocial(list);
      }
      return;
    }

    const colMove = target.closest<HTMLButtonElement>('[data-col-move]');
    const colRemove = target.closest<HTMLButtonElement>('[data-col-remove]');
    const colLinkAdd = target.closest<HTMLButtonElement>('[data-col-link-add]');
    if (colMove || colRemove || colLinkAdd) {
      const list = readColumnRows();
      const index = Number((colMove || colRemove || colLinkAdd)!.dataset.index);
      if (!Number.isNaN(index)) {
        if (colRemove) list.splice(index, 1);
        else if (colMove) move(list, index, Number(colMove.dataset.colMove));
        else if (colLinkAdd && list[index]) list[index].links.push({ label: '', href: '/' });
        paintColumns(list);
      }
      return;
    }

    const linkMove = target.closest<HTMLButtonElement>('[data-link-move]');
    const linkRemove = target.closest<HTMLButtonElement>('[data-link-remove]');
    if (linkMove || linkRemove) {
      const row = (linkMove || linkRemove)!.closest<HTMLElement>('[data-link-row]');
      const container = row?.closest<HTMLElement>('[data-col-links]');
      if (row && container) {
        const columns = readColumnRows();
        const colIndex = Number(container.closest<HTMLElement>('[data-col-row]')?.dataset.index ?? -1);
        const index = Number((linkMove || linkRemove)!.dataset.index);
        const column = columns.find((_, i) => i === colIndex);
        if (column && !Number.isNaN(index)) {
          if (linkRemove) column.links.splice(index, 1);
          else if (linkMove) move(column.links, index, Number(linkMove.dataset.linkMove));
          paintColumns(columns);
        }
      } else if (row && row.closest('#site-footer-rows')) {
        const list = readPlainLinks('site-footer-rows');
        const index = Number((linkMove || linkRemove)!.dataset.index);
        if (!Number.isNaN(index)) {
          if (linkRemove) list.splice(index, 1);
          else if (linkMove) move(list, index, Number(linkMove.dataset.linkMove));
          const host = byId('site-footer-rows');
          if (host) host.innerHTML = renderLinkRows(list, 'footer');
        }
      }
      return;
    }

    const sectionMove = target.closest<HTMLButtonElement>('[data-section-move]');
    if (sectionMove) {
      const list = readSectionRows();
      const index = Number(sectionMove.dataset.index);
      if (!Number.isNaN(index)) {
        move(list, index, Number(sectionMove.dataset.sectionMove));
        paintSections(list);
      }
    }
  });

  // Swap the preview in place: a full rerender would discard the unsaved form state.
  const paintPreview = (id: string, src: string) => {
    const preview = byId(`${id}-preview`) || byId(`${id}-preview-empty`);
    const box = preview?.parentElement;
    if (!box) return;
    box.innerHTML = src
      ? `<img id="${id}-preview" src="${src}" alt="" class="h-full w-full object-contain" />`
      : `<span id="${id}-preview-empty" class="text-[10px] text-[var(--text-muted)]">নেই</span>`;
  };

  const bindImagePicker = (id: string, assign: (value: string | null) => void) => {
    const fileInput = byId<HTMLInputElement>(`${id}-file`);
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const processed = await processImageUpload(file, 1200);
        assign(processed.dataUrl);
        paintPreview(id, processed.dataUrl);
        showToast('ছবি প্রস্তুত — "সেটিংস সংরক্ষণ করুন" চাপুন।', 'info');
      } catch (err) {
        showToast((err as Error).message, 'error');
        fileInput.value = '';
      }
    });
    byId(`${id}-clear`)?.addEventListener('click', () => {
      assign('');
      paintPreview(id, '');
      if (fileInput) fileInput.value = '';
    });
  };

  bindImagePicker('site-logo', (value) => { siteLogoDraft = value; });
  bindImagePicker('site-hero-image', (value) => { siteHeroImageDraft = value; });
  bindImagePicker('site-footer-logo', (value) => { siteFooterLogoDraft = value; });
  bindImagePicker('site-og-image', (value) => { siteOgImageDraft = value; });

  document.getElementById('site-reset')?.addEventListener('click', () => {
    siteNavDraft = DEFAULT_NAV_LINKS.map((link) => ({ ...link }));
    siteFooterDraft = DEFAULT_FOOTER_LINKS.map((link) => ({ ...link }));
    siteSocialDraft = [];
    siteColumnDraft = [];
    siteSectionDraft = DEFAULT_HOME_SECTIONS.map((section) => ({ ...section }));
    siteLogoDraft = '';
    siteHeroImageDraft = '';
    siteFooterLogoDraft = '';
    siteOgImageDraft = '';
    updateSettings({
      customPages: undefined,
      seoKeywords: undefined,
      ogImageUrl: undefined,
      navLinks: undefined,
      footerLinks: undefined,
      footerCopyright: undefined,
      siteName: INITIAL_SETTINGS.siteName,
      siteTagline: INITIAL_SETTINGS.siteTagline,
      heroHeadline: INITIAL_SETTINGS.heroHeadline,
      heroSubtitle: INITIAL_SETTINGS.heroSubtitle,
      heroCtaText: INITIAL_SETTINGS.heroCtaText,
      contactEmail: INITIAL_SETTINGS.contactEmail,
      heroCtaHref: undefined,
      heroCtaVisible: undefined,
      heroSecondaryCtaText: undefined,
      heroSecondaryCtaHref: undefined,
      heroBackgroundMode: undefined,
      heroImageUrl: undefined,
      heroImageAlt: undefined,
      heroGradientFrom: undefined,
      heroGradientTo: undefined,
      heroSolidColor: undefined,
      homeSections: undefined,
      footerAbout: undefined,
      footerLogoUrl: undefined,
      footerPhone: undefined,
      footerAddress: undefined,
      footerColumns: undefined,
      socialLinks: undefined,
      logoUrl: undefined,
      logoAlt: undefined,
      showHeaderSearch: undefined,
      showHeaderThemeToggle: undefined,
      showHeaderAuthButton: undefined,
      showWorldMenu: undefined,
      showPillarsMenu: undefined,
      announcement: undefined,
    });
    showToast('সাইটের সব সেটিংস ডিফল্টে ফেরানো হয়েছে।', 'info');
    rerender();
  });

  document.getElementById('site-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cleanNav = readNavRows().filter((link) => link.label && link.href);
    const cleanFooter = readPlainLinks('site-footer-rows').filter((link) => link.label && link.href);
    const cleanColumns = readColumnRows()
      .map((col) => ({ ...col, links: col.links.filter((link) => link.label && link.href) }))
      .filter((col) => col.title || col.links.length > 0);
    const cleanSocial = readSocialRows().filter((item) => item.url);
    const sections = readSectionRows();

    const patch: Partial<SiteSettings> = {
      siteName: byId<HTMLInputElement>('site-name')?.value.trim() || 'পরিসর',
      siteTagline: byId<HTMLInputElement>('site-tagline')?.value.trim() || '',
      contactEmail: byId<HTMLInputElement>('site-footer-email')?.value.trim() || '',
      logoAlt: byId<HTMLInputElement>('site-logo-alt')?.value.trim() || undefined,
      showHeaderSearch: Boolean(byId<HTMLInputElement>('site-show-search')?.checked),
      showHeaderThemeToggle: Boolean(byId<HTMLInputElement>('site-show-theme')?.checked),
      showHeaderAuthButton: Boolean(byId<HTMLInputElement>('site-show-auth')?.checked),
      showWorldMenu: Boolean(byId<HTMLInputElement>('site-world-menu')?.checked),
      showPillarsMenu: Boolean(byId<HTMLInputElement>('site-pillars-menu')?.checked),
      navLinks: cleanNav,
      footerLinks: cleanFooter,

      heroHeadline: byId<HTMLInputElement>('site-hero-title')?.value.trim() || '',
      heroSubtitle: byId<HTMLTextAreaElement>('site-hero-sub')?.value.trim() || '',
      heroCtaText: byId<HTMLInputElement>('site-cta-text')?.value.trim() || '',
      heroCtaHref: byId<HTMLInputElement>('site-cta-href')?.value.trim() || undefined,
      heroCtaVisible: Boolean(byId<HTMLInputElement>('site-cta-visible')?.checked),
      heroSecondaryCtaText: byId<HTMLInputElement>('site-cta2-text')?.value.trim() || undefined,
      heroSecondaryCtaHref: byId<HTMLInputElement>('site-cta2-href')?.value.trim() || undefined,
      heroBackgroundMode: (byId<HTMLSelectElement>('site-hero-bg-mode')?.value || 'none') as SiteSettings['heroBackgroundMode'],
      heroImageAlt: byId<HTMLInputElement>('site-hero-image-alt')?.value.trim() || undefined,
      heroGradientFrom: byId<HTMLInputElement>('site-hero-grad-from')?.value || undefined,
      heroGradientTo: byId<HTMLInputElement>('site-hero-grad-to')?.value || undefined,
      heroSolidColor: byId<HTMLInputElement>('site-hero-solid')?.value || undefined,
      homeSections: sections,

      footerCopyright: byId<HTMLInputElement>('site-copyright')?.value.trim() || undefined,
      footerColumns: cleanColumns,
      socialLinks: cleanSocial,
      seoKeywords: byId<HTMLInputElement>('site-seo-keywords')?.value.trim() || undefined,
      announcement: {
        enabled: Boolean(byId<HTMLInputElement>('site-ann-enabled')?.checked),
        text: byId<HTMLInputElement>('site-ann-text')?.value.trim() || '',
        href: byId<HTMLInputElement>('site-ann-href')?.value.trim() || '',
      },
    };
    if (siteLogoDraft !== null) patch.logoUrl = siteLogoDraft || undefined;
    if (siteHeroImageDraft !== null) patch.heroImageUrl = siteHeroImageDraft || undefined;
    if (siteFooterLogoDraft !== null) patch.footerLogoUrl = siteFooterLogoDraft || undefined;
    if (siteOgImageDraft !== null) patch.ogImageUrl = siteOgImageDraft || undefined;

    updateSettings(patch);
    siteLogoDraft = null;
    siteHeroImageDraft = null;
    siteFooterLogoDraft = null;
    siteOgImageDraft = null;
    siteNavDraft = cleanNav;
    siteFooterDraft = cleanFooter;
    siteColumnDraft = cleanColumns;
    siteSocialDraft = cleanSocial;
    siteSectionDraft = sections;
    await finishRemoteSave('সাইটের সব সেটিংস সংরক্ষিত হয়েছে।', rerender);
  });
  // Pages CMS: create, edit, publish and delete admin-authored pages
  document.querySelectorAll<HTMLButtonElement>('[data-edit-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingPageId = btn.dataset.editPage || null;
      rerender();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-del-page]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const page = getCustomPages().find((item) => item.id === btn.dataset.delPage);
      if (!page) return;
      if (!window.confirm(`"${page.title}" পাতা মুছে ফেলবেন?`)) return;
      const remaining = getCustomPages().filter((item) => item.id !== page.id);
      if (editingPageId === page.id) editingPageId = null;
      updateSettings({ customPages: remaining });
      await finishRemoteSave('পাতা মুছে ফেলা হয়েছে।', rerender);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-new-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingPageId = null;
      rerender();
    });
  });
  document.getElementById('page-cancel')?.addEventListener('click', () => {
    editingPageId = null;
    rerender();
  });
  document.getElementById('page-slug-from-title')?.addEventListener('click', () => {
    const title = (document.getElementById('page-title') as HTMLInputElement | null)?.value.trim() || '';
    const slug = title.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '');
    const slugInput = document.getElementById('page-slug') as HTMLInputElement | null;
    if (slugInput) slugInput.value = slug;
  });
  document.getElementById('page-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = (document.getElementById('page-id') as HTMLInputElement | null)?.value || '';
    const title = (document.getElementById('page-title') as HTMLInputElement | null)?.value.trim() || '';
    const rawSlug = (document.getElementById('page-slug') as HTMLInputElement | null)?.value.trim() || '';
    const subtitle = (document.getElementById('page-subtitle') as HTMLInputElement | null)?.value.trim() || '';
    const bodyHtml = (document.getElementById('page-body') as HTMLTextAreaElement | null)?.value || '';
    const isPublished = Boolean((document.getElementById('page-published') as HTMLInputElement | null)?.checked);
    const slug = rawSlug
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}-]+/gu, '-')
      .replace(/^-+|-+$/g, '');
    if (!title || !slug) {
      showToast('পাতার শিরোনাম ও ঠিকানা দুটোই দিন।', 'error');
      return;
    }
    const pages = getCustomPages();
    if (pages.some((page) => page.slug.toLowerCase() === slug && page.id !== id)) {
      showToast('এই ঠিকানায় আগেই একটি পাতা আছে।', 'error');
      return;
    }
    const existing = pages.find((page) => page.id === id);
    const next = existing
      ? pages.map((page) =>
          page.id === id ? { ...page, title, slug, subtitle, bodyHtml, isPublished, updatedAt: new Date().toISOString() } : page,
        )
      : [
          ...pages,
          {
            id: `page-${Date.now()}`,
            slug,
            title,
            subtitle,
            bodyHtml,
            isPublished,
            updatedAt: new Date().toISOString(),
          },
        ];
    updateSettings({ customPages: next });
    editingPageId = null;
    await finishRemoteSave(existing ? 'পাতা হালনাগাদ হয়েছে।' : 'নতুন পাতা তৈরি হয়েছে।', rerender);
  });

  // Settings events
  document.getElementById('admin-settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const accentRadio = document.querySelector('input[name="st-accent"]:checked') as HTMLInputElement | null;
    updateSettings({
      siteName: (document.getElementById('st-name') as HTMLInputElement).value.trim() || 'পরিসর',
      contactEmail: (document.getElementById('st-email') as HTMLInputElement).value.trim(),
      siteTagline: (document.getElementById('st-tagline') as HTMLInputElement).value.trim(),
      heroHeadline: (document.getElementById('st-hero-title') as HTMLInputElement).value.trim(),
      heroSubtitle: (document.getElementById('st-hero-sub') as HTMLTextAreaElement).value.trim(),
      editorialDisclaimer: (document.getElementById('st-disclaimer') as HTMLTextAreaElement).value.trim(),
      accentPreset: (accentRadio?.value as AccentPreset) || 'lapis',
      showEmptyTopicsInNav: (document.getElementById('st-show-empty') as HTMLInputElement).checked,
    });
    await finishRemoteSave('সাইট সেটিংস সংরক্ষিত হয়েছে।', rerender);
  });

  document.getElementById('export-sql-btn')?.addEventListener('click', () => {
    downloadFile('porishor_taxonomy_seed.sql', exportTaxonomySqlSeed(), 'text/sql;charset=utf-8');
    showToast('SQL ফাইল ডাউনলোড শুরু হয়েছে।', 'success');
  });
  document.getElementById('export-json-btn')?.addEventListener('click', () => {
    downloadFile('porishor_backup.json', exportDatabaseJson(), 'application/json;charset=utf-8');
    showToast('JSON ব্যাকআপ ডাউনলোড শুরু হয়েছে।', 'success');
  });
  document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
    document.getElementById('reset-confirm-row')?.classList.remove('hidden');
  });
  document.getElementById('reset-confirm-no')?.addEventListener('click', () => {
    document.getElementById('reset-confirm-row')?.classList.add('hidden');
  });
  document.getElementById('reset-confirm-yes')?.addEventListener('click', () => {
    resetDemoDatabase();
    showToast('প্রাথমিক ডেমো ডেটা ফিরিয়ে আনা হয়েছে।', 'success');
    rerender();
  });
}
