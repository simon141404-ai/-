import type { AccentPreset, Post } from '../types';
import {
  addMediaItem,
  addTopic,
  deleteMediaItem,
  deleteMessage,
  deletePost,
  exportDatabaseJson,
  exportTaxonomySqlSeed,
  getDb,
  getPillarById,
  getPostCountByPillar,
  getPostCountByTopic,
  getTopicById,
  markMessageRead,
  resetDemoDatabase,
  togglePostFeatured,
  togglePostPublish,
  updateMediaAlt,
  updatePillar,
  updateSettings,
  updateTopic,
  upsertPost,
  flushRemoteWrites,
  initializeRemoteData,
} from '../services/dataStore';
import {
  DEFAULT_DEMO_EMAIL,
  DEFAULT_DEMO_PASS,
  getAdminSession,
  loginAdmin,
  logoutAdmin,
} from '../services/authService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { uploadPodcastAudio } from '../services/remoteStore';
import { icons } from '../components/icons';
import { showToast } from '../components/ui';
import {
  cleanPastedHtml,
  escapeHtml,
  formatDhakaDate,
  normalizeBn,
  processImageUpload,
  sanitizeArticleHtml,
  toBnDigits,
  updateDocumentMeta,
} from '../utils/format';

export type AdminTab = 'overview' | 'articles' | 'editor' | 'taxonomy' | 'media' | 'messages' | 'settings';

let activeTab: AdminTab = 'overview';
let editingPostId: string | null = null;
let articleFilter: 'all' | 'published' | 'draft' | 'featured' = 'all';
let articleSearch = '';
let taxonomyPillarFilter = '';
let taxonomySearch = '';
let pendingDeletePostId: string | null = null;

export function setAdminTab(tab: AdminTab, postId: string | null = null): void {
  activeTab = tab;
  editingPostId = postId;
}

/** Protected Admin Login View (/admin/login) */
export function renderAdminLoginPage(): string {
  const { settings } = getDb();
  updateDocumentMeta({
    title: `সম্পাদক লগইন — ${settings.siteName}`,
    description: 'সংরক্ষিত সম্পাদক প্যানেল প্রবেশদ্বার।',
    robots: 'noindex, nofollow',
  });

  const localPreviewCredentials = import.meta.env.DEV && !isSupabaseConfigured() && DEFAULT_DEMO_EMAIL && DEFAULT_DEMO_PASS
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
            <input id="login-email" type="email" required autocomplete="username" placeholder="আপনার Admin ইমেইল" class="w-full h-11 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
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

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!emailEl || !passEl || !errEl) return;
    const res = await loginAdmin(emailEl.value, passEl.value);
    if (!res.ok) {
      errEl.textContent = res.error || 'লগইন ব্যর্থ হয়েছে।';
      errEl.classList.remove('hidden');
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
    title: `সম্পাদক প্যানেল — ${settings.siteName}`,
    description: 'কনটেন্ট, স্তম্ভ, বিষয়, মিডিয়া ও সেটিংস ব্যবস্থাপনা।',
    robots: 'noindex, nofollow',
  });

  const navItems: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'পরিসংখ্যান' },
    { id: 'articles', label: 'প্রবন্ধসমূহ' },
    { id: 'editor', label: editingPostId ? 'সম্পাদনা' : 'নতুন প্রবন্ধ' },
    { id: 'taxonomy', label: 'স্তম্ভ ও বিষয়' },
    { id: 'media', label: 'মিডিয়া' },
    { id: 'messages', label: `বার্তা${unreadCount > 0 ? ` (${toBnDigits(unreadCount)})` : ''}` },
    { id: 'settings', label: 'সেটিংস' },
  ];

  let bodyHtml = '';
  if (activeTab === 'overview') bodyHtml = renderOverviewTab();
  else if (activeTab === 'articles') bodyHtml = renderArticlesTab();
  else if (activeTab === 'editor') bodyHtml = renderEditorTab();
  else if (activeTab === 'taxonomy') bodyHtml = renderTaxonomyTab();
  else if (activeTab === 'media') bodyHtml = renderMediaTab();
  else if (activeTab === 'messages') bodyHtml = renderMessagesTab();
  else if (activeTab === 'settings') bodyHtml = renderSettingsTab();

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <!-- Top Admin Bar -->
      <div class="pb-6 mb-6 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p class="text-xs text-[var(--text-muted)]">সম্পাদক প্যানেল · ${escapeHtml(session?.displayName || 'মালিক')} (${escapeHtml(session?.email || '')})</p>
          <h1 class="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-0.5">
            ${escapeHtml(settings.siteName)} — কনটেন্ট ব্যবস্থাপনা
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

      <!-- Layout: Responsive Nav Strip + Content Workspace -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <nav aria-label="সম্পাদক মেনু" class="lg:col-span-2 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
          ${navItems
            .map(
              (item) => `
            <button
              type="button"
              data-admin-tab="${item.id}"
              class="px-3.5 py-2.5 rounded-lg text-sm font-medium text-left whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
              }"
            >
              ${escapeHtml(item.label)}
            </button>`,
            )
            .join('')}
        </nav>

        <section class="lg:col-span-10 min-w-0">
          ${bodyHtml}
        </section>
      </div>
    </div>
  `;
}

function renderOverviewTab(): string {
  const db = getDb();
  const published = db.posts.filter((p) => p.status === 'published');
  const drafts = db.posts.filter((p) => p.status === 'draft');
  const totalViews = db.posts.reduce((acc, p) => acc + p.totalViews, 0);
  const unreadMessages = db.messages.filter((m) => !m.isRead).length;
  const activeTopicsWithPosts = db.topics.filter((t) => getPostCountByTopic(t.id) > 0).length;
  const topPosts = [...published].sort((a, b) => b.totalViews - a.totalViews).slice(0, 6);

  return `
    <div class="space-y-8">
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
          <div class="text-xs text-[var(--text-muted)]">প্রকাশিত প্রবন্ধ</div>
          <div class="font-editorial text-3xl font-bold tabular-nums mt-1">${toBnDigits(published.length)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">খসড়া: ${toBnDigits(drafts.length)}</div>
        </div>
        <div class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
          <div class="text-xs text-[var(--text-muted)]">মোট পাঠসংখ্যা</div>
          <div class="font-editorial text-3xl font-bold tabular-nums mt-1">${toBnDigits(totalViews)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">দৈনিক সমষ্টিগত</div>
        </div>
        <div class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
          <div class="text-xs text-[var(--text-muted)]">স্তম্ভ ও বিষয়</div>
          <div class="font-editorial text-3xl font-bold tabular-nums mt-1">${toBnDigits(db.pillars.length)} / ${toBnDigits(db.topics.length)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">সক্রিয় বিষয়: ${toBnDigits(activeTopicsWithPosts)}</div>
        </div>
        <div class="p-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)]">
          <div class="text-xs text-[var(--text-muted)]">অপঠিত বার্তা</div>
          <div class="font-editorial text-3xl font-bold tabular-nums mt-1">${toBnDigits(unreadMessages)}</div>
          <div class="text-xs text-[var(--text-muted)] mt-1">মোট বার্তা: ${toBnDigits(db.messages.length)}</div>
        </div>
      </div>

      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 class="font-editorial text-xl font-semibold">সর্বাধিক পঠিত প্রবন্ধ</h2>
          <button type="button" data-admin-tab="articles" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সব প্রবন্ধ</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-[var(--bg-surface)]/70 text-xs text-[var(--text-muted)]">
              <tr>
                <th class="px-5 py-3 font-medium">শিরোনাম</th>
                <th class="px-4 py-3 font-medium">স্তম্ভ</th>
                <th class="px-4 py-3 font-medium text-right">পাঠসংখ্যা</th>
                <th class="px-5 py-3 font-medium text-right">সম্পাদনা</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-hairline)]">
              ${topPosts
                .map((p) => {
                  const pillar = getPillarById(p.pillarId);
                  return `
                    <tr>
                      <td class="px-5 py-3 font-medium text-[var(--text-primary)] max-w-sm truncate">${escapeHtml(p.title)}</td>
                      <td class="px-4 py-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">${escapeHtml(pillar?.nameBn || '')}</td>
                      <td class="px-4 py-3 text-right tabular-nums text-[var(--text-secondary)]">${toBnDigits(p.totalViews)}</td>
                      <td class="px-5 py-3 text-right">
                        <button type="button" data-edit-post="${escapeHtml(p.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সম্পাদনা</button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderArticlesTab(): string {
  const db = getDb();
  const norm = normalizeBn(articleSearch);
  const filtered = db.posts
    .filter((p) => {
      if (articleFilter === 'published' && p.status !== 'published') return false;
      if (articleFilter === 'draft' && p.status !== 'draft') return false;
      if (articleFilter === 'featured' && !p.isFeatured) return false;
      if (!norm) return true;
      return normalizeBn(p.title).includes(norm) || normalizeBn(p.summary).includes(norm);
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] w-fit">
          ${(['all', 'published', 'draft', 'featured'] as const)
            .map((key) => {
              const labels = { all: 'সব', published: 'প্রকাশিত', draft: 'খসড়া', featured: 'নির্বাচিত' };
              return `<button type="button" data-art-filter="${key}" class="px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                articleFilter === key
                  ? 'bg-[var(--bg-reading)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }">${labels[key]}</button>`;
            })
            .join('')}
        </div>
        <input
          type="search"
          id="admin-article-search"
          value="${escapeHtml(articleSearch)}"
          placeholder="প্রবন্ধ খুঁজুন..."
          class="h-10 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm outline-none focus:border-[var(--accent)] sm:w-64"
        />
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
                            <span class="text-xs font-medium ${p.status === 'published' ? 'text-[var(--status-success)]' : 'text-[var(--status-warn)]'}">
                              ${p.status === 'published' ? 'প্রকাশিত' : 'খসড়া'}
                            </span>
                            ${p.isFeatured ? `<span class="text-xs text-[var(--accent-text)]"> · নির্বাচিত</span>` : ''}
                          </td>
                          <td class="px-4 py-3.5 text-right tabular-nums text-xs text-[var(--text-secondary)]">${toBnDigits(p.totalViews)}</td>
                          <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                            <button type="button" data-toggle-pub="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${p.status === 'published' ? 'খসড়া করুন' : 'প্রকাশ করুন'}</button>
                            <button type="button" data-toggle-feat="${escapeHtml(p.id)}" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] cursor-pointer">${p.isFeatured ? 'আন-ফিচার' : 'নির্বাচিত'}</button>
                            <button type="button" data-edit-post="${escapeHtml(p.id)}" class="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer">সম্পাদনা</button>
                            ${p.status === 'published' ? `<a href="/post/${escapeHtml(p.slug)}" data-link class="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">দেখুন</a>` : ''}
                            <button type="button" data-del-post="${escapeHtml(p.id)}" class="text-xs text-[var(--status-error)] hover:underline cursor-pointer">মুছুন</button>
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
          <input id="ed-author" type="text" value="${escapeHtml(existing?.authorName || 'সম্পাদনা পর্ষদ')}" class="w-full h-10 px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm outline-none focus:border-[var(--accent)]" />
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
        <input id="ed-cover-caption" type="text" value="${escapeHtml(existing?.coverCaption || '')}" placeholder="ছবির ক্যাপশন (ঐচ্ছিক)" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
      </div>


      <section class="p-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]/60 space-y-3">
        <h3 class="text-sm font-semibold">পডকাস্ট অডিও (ঐচ্ছিক)</h3>
        <p class="text-xs text-[var(--text-muted)]">MP3 / M4A / AAC / OGG / WAV / WebM · সর্বোচ্চ ২০০ MB</p>
        <label class="inline-flex px-4 py-2 rounded-lg border text-sm cursor-pointer">অডিও ফাইল আপলোড<input type="file" id="ed-audio-file" accept="audio/*" class="hidden" /></label>
        <p id="ed-audio-status" class="text-xs text-[var(--text-muted)]">${existing?.audioUrl ? 'অডিও যুক্ত আছে।' : 'এখনো অডিও আপলোড করা হয়নি।'}</p>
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
            <button type="button" data-fmt="h2" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">H2</button>
            <button type="button" data-fmt="h3" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">H3</button>
            <button type="button" data-fmt="p" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">অনুচ্ছেদ</button>
            <button type="button" data-fmt="strong" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-bold hover:bg-[var(--bg-surface)] cursor-pointer">B</button>
            <button type="button" data-fmt="quote" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">উদ্ধৃতি</button>
            <button type="button" data-fmt="ul" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-surface)] cursor-pointer">তালিকা</button>
            <button type="button" id="ed-clean-html" class="px-2 py-1 rounded border border-[var(--border-hairline)] text-xs text-[var(--accent-text)] hover:bg-[var(--bg-surface)] cursor-pointer">পরিষ্কার</button>
            <button type="button" id="ed-toggle-preview" class="px-2.5 py-1 rounded border border-[var(--border-strong)] text-xs font-medium bg-[var(--bg-surface)] cursor-pointer">প্রিভিউ</button>
          </div>
        </div>
        <textarea id="ed-body" rows="12" required class="w-full p-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm font-mono leading-relaxed outline-none focus:border-[var(--accent)]">${escapeHtml(existing?.bodyHtml || '<p>আপনার প্রবন্ধ এখানে লিখুন...</p>')}</textarea>
        <div id="ed-preview-box" class="hidden mt-3 p-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] article-prose" lang="bn"></div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-hairline)] items-center">
        <div>
          <label for="ed-status" class="block text-xs text-[var(--text-muted)] mb-1">প্রকাশ অবস্থা</label>
          <select id="ed-status" class="w-full h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-sm">
            <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>প্রকাশিত</option>
            <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>খসড়া</option>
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
  const pillars = [...db.pillars].sort((a, b) => a.sortOrder - b.sortOrder);
  const norm = normalizeBn(taxonomySearch);
  const filteredTopics = db.topics.filter((t) => {
    if (taxonomyPillarFilter && t.pillarId !== taxonomyPillarFilter) return false;
    if (!norm) return true;
    return normalizeBn(t.nameBn).includes(norm) || normalizeBn(t.nameEn).includes(norm);
  });

  return `
    <div class="space-y-8">
      <!-- 12 Pillars Manager -->
      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)]">
          <h2 class="font-editorial text-xl font-semibold">১২টি জ্ঞানস্তম্ভ ব্যবস্থাপনা</h2>
        </div>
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
                  <span>সক্রিয়</span>
                </label>
                <button type="button" data-save-pillar="${escapeHtml(p.id)}" class="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-strong)] font-medium hover:bg-[var(--accent-soft)] cursor-pointer">সংরক্ষণ</button>
              </div>
            </div>`,
            )
            .join('')}
        </div>
      </div>

      <!-- 140 Topics Manager -->
      <div class="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] overflow-hidden">
        <div class="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 class="font-editorial text-xl font-semibold">বিষয় ব্যবস্থাপনা (মোট ${toBnDigits(db.topics.length)}টি)</h2>
          <div class="flex flex-wrap gap-2">
            <select id="tax-pillar-filter" class="h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs">
              <option value="">সকল স্তম্ভ</option>
              ${pillars.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === taxonomyPillarFilter ? 'selected' : ''}>${toBnDigits(p.sortOrder)}. ${escapeHtml(p.nameBn)}</option>`).join('')}
            </select>
            <input type="search" id="tax-topic-search" value="${escapeHtml(taxonomySearch)}" placeholder="বিষয় খুঁজুন..." class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs" />
          </div>
        </div>

        <form id="add-topic-form" class="p-4 bg-[var(--bg-surface)]/45 border-b border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select id="new-topic-pillar" required class="h-9 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs">
            ${pillars.map((p) => `<option value="${escapeHtml(p.id)}">${toBnDigits(p.sortOrder)}. ${escapeHtml(p.nameBn)}</option>`).join('')}
          </select>
          <input id="new-topic-bn" type="text" required placeholder="নতুন বিষয়ের বাংলা নাম" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <input id="new-topic-en" type="text" required placeholder="English Name" class="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs" />
          <button type="submit" class="h-9 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium cursor-pointer">বিষয় যোগ করুন</button>
        </form>

        <div class="max-h-[460px] overflow-y-auto divide-y divide-[var(--border-hairline)]">
          ${filteredTopics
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
                      <span>সক্রিয়</span>
                    </label>
                    <button type="button" data-save-topic="${escapeHtml(t.id)}" class="px-2.5 py-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-surface)] cursor-pointer">সংরক্ষণ</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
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
              <div class="mt-auto pt-2 flex items-center justify-between gap-2 text-xs">
                <button type="button" data-save-media="${escapeHtml(m.id)}" class="text-[var(--accent-text)] font-medium hover:underline cursor-pointer">অল্ট সংরক্ষণ</button>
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

function renderSettingsTab(): string {
  const { settings } = getDb();
  const accents: { id: AccentPreset; label: string; swatch: string }[] = [
    { id: 'lapis', label: 'ডিপ ল্যাপিস', swatch: '#1e3a8a' },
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
      if (activeTab !== 'editor') editingPostId = null;
      pendingDeletePostId = null;
      rerender();
    });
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

  // Editor events
  const edPillar = document.getElementById('ed-pillar') as HTMLSelectElement | null;
  const edTopic = document.getElementById('ed-topic') as HTMLSelectElement | null;
  edPillar?.addEventListener('change', () => {
    if (!edTopic) return;
    const topics = getDb().topics.filter((t) => t.pillarId === edPillar.value);
    edTopic.innerHTML = topics
      .map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.nameBn)}</option>`)
      .join('');
  });

  const edCoverPick = document.getElementById('ed-cover-pick') as HTMLSelectElement | null;
  const edCoverUrl = document.getElementById('ed-cover-url') as HTMLInputElement | null;
  const edCoverAlt = document.getElementById('ed-cover-alt') as HTMLInputElement | null;
  edCoverPick?.addEventListener('change', () => {
    if (edCoverUrl) edCoverUrl.value = edCoverPick.value;
    const opt = edCoverPick.selectedOptions[0];
    if (edCoverAlt && opt?.dataset.alt && !edCoverAlt.value.trim()) {
      edCoverAlt.value = opt.dataset.alt;
    }
  });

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
      const uploaded = await uploadPodcastAudio(file, idInput.value);
      (document.getElementById('ed-audio-url') as HTMLInputElement).value = uploaded.url;
      const title = document.getElementById('ed-audio-title') as HTMLInputElement;
      if (!title.value.trim()) title.value = file.name.replace(/\.[^.]+$/, '');
      const audio = document.createElement('audio'); audio.preload = 'metadata'; audio.src = URL.createObjectURL(file);
      audio.onloadedmetadata = () => { (document.getElementById('ed-audio-duration') as HTMLInputElement).value = String(Math.round(audio.duration)); URL.revokeObjectURL(audio.src); };
      if (status) status.textContent = 'অডিও আপলোড হয়েছে। এবার প্রবন্ধ সংরক্ষণ করুন।';
      showToast('অডিও আপলোড সম্পন্ন।', 'success');
    } catch (err) { if (status) status.textContent = err instanceof Error ? err.message : 'আপলোড ব্যর্থ'; showToast(err instanceof Error ? err.message : 'আপলোড ব্যর্থ', 'error'); }
  });

  const edBody = document.getElementById('ed-body') as HTMLTextAreaElement | null;
  const edPreview = document.getElementById('ed-preview-box');

  const wrapSelection = (before: string, after: string) => {
    if (!edBody) return;
    const start = edBody.selectionStart;
    const end = edBody.selectionEnd;
    const sel = edBody.value.slice(start, end) || 'লেখা লিখুন';
    edBody.value = edBody.value.slice(0, start) + before + sel + after + edBody.value.slice(end);
    edBody.focus();
  };

  document.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.fmt;
      if (fmt === 'h2') wrapSelection('\n<h2>', '</h2>\n');
      else if (fmt === 'h3') wrapSelection('\n<h3>', '</h3>\n');
      else if (fmt === 'p') wrapSelection('\n<p>', '</p>\n');
      else if (fmt === 'strong') wrapSelection('<strong>', '</strong>');
      else if (fmt === 'quote') wrapSelection('\n<blockquote>', '</blockquote>\n');
      else if (fmt === 'ul') wrapSelection('\n<ul>\n  <li>', '</li>\n</ul>\n');
    });
  });

  document.getElementById('ed-clean-html')?.addEventListener('click', () => {
    if (!edBody) return;
    edBody.value = cleanPastedHtml(edBody.value);
    showToast('HTML পরিষ্কার ও নিরাপদ করা হয়েছে।', 'success');
  });

  document.getElementById('ed-toggle-preview')?.addEventListener('click', () => {
    if (!edBody || !edPreview) return;
    const willShow = edPreview.classList.contains('hidden');
    if (willShow) {
      edPreview.innerHTML = sanitizeArticleHtml(edBody.value);
      edPreview.classList.remove('hidden');
    } else {
      edPreview.classList.add('hidden');
    }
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
      audioUrl: (document.getElementById('ed-audio-url') as HTMLInputElement).value,
      audioTitle: (document.getElementById('ed-audio-title') as HTMLInputElement).value,
      audioDescription: (document.getElementById('ed-audio-description') as HTMLTextAreaElement).value,
      audioDurationSeconds: Number((document.getElementById('ed-audio-duration') as HTMLInputElement).value) || 0,
      audioFileSizeBytes: (document.getElementById('ed-audio-file') as HTMLInputElement).files?.[0]?.size,
      audioMimeType: (document.getElementById('ed-audio-file') as HTMLInputElement).files?.[0]?.type,
      authorName: (document.getElementById('ed-author') as HTMLInputElement).value,
      status: (document.getElementById('ed-status') as HTMLSelectElement).value as 'draft' | 'published',
      isFeatured: (document.getElementById('ed-featured') as HTMLInputElement).checked,
      featuredOrder: Number((document.getElementById('ed-featured-order') as HTMLInputElement).value) || 1,
    });
    const message = saved.status === 'published' ? 'প্রবন্ধ প্রকাশিত ও সংরক্ষিত হয়েছে।' : 'খসড়া সংরক্ষিত হয়েছে।';
    void finishRemoteSave(message, () => {
      editingPostId = null;
      activeTab = 'articles';
      rerender();
    }, rerender);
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

  document.querySelectorAll<HTMLButtonElement>('[data-del-media]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      deleteMediaItem(btn.dataset.delMedia || '');
      await finishRemoteSave('মিডিয়া মুছে ফেলা হয়েছে।', rerender);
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
