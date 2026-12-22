import {
  clearBookmarks,
  getBookmarks,
  getCompletedPosts,
  getDb,
  getPublishedPosts,
} from '../services/dataStore';
import { renderArticleCard, renderEmptyState, showToast } from '../components/ui';
import { toBnDigits, updateDocumentMeta } from '../utils/format';

export function renderSavedPage(): string {
  const { settings } = getDb();
  const savedIds = new Set(getBookmarks());
  const completedIds = new Set(getCompletedPosts());
  const savedPosts = getPublishedPosts().filter((p) => savedIds.has(p.id));

  updateDocumentMeta({
    title: `সংরক্ষিত প্রবন্ধ — ${settings.siteName}`,
    description: 'পরে পড়ার জন্য আপনার ব্রাউজারে সংরক্ষিত প্রবন্ধের তালিকা।',
    robots: 'noindex, nofollow',
  });

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <header class="pb-8 mb-10 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p class="text-xs font-medium text-[var(--accent-text)] mb-2">ব্যক্তিগত পাঠতালিকা</p>
          <h1 class="font-editorial text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            সংরক্ষিত প্রবন্ধ (${toBnDigits(savedPosts.length)})
          </h1>
          <p class="text-sm text-[var(--text-secondary)] mt-2">
            কোনো অ্যাকাউন্ট ছাড়াই আপনার সংরক্ষিত লেখাগুলো এই ব্রাউজারেই সুরক্ষিত থাকে। পড়া সম্পন্ন হয়েছে: ${toBnDigits(completedIds.size)}টি।
          </p>
        </div>

        ${
          savedPosts.length > 0
            ? `<button type="button" id="saved-clear-btn" class="px-4 py-2 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer self-start sm:self-auto whitespace-nowrap">তালিকা খালি করুন</button>`
            : ''
        }
      </header>

      <div id="saved-confirm-bar" class="hidden mb-6 p-4 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error-bg)] flex items-center justify-between gap-4 text-sm">
        <span class="text-[var(--text-primary)]">আপনি কি নিশ্চিতভাবে সব সংরক্ষিত প্রবন্ধ সরাতে চান?</span>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" id="saved-confirm-yes" class="px-3.5 py-1.5 rounded-lg bg-[var(--status-error)] text-white text-xs font-medium cursor-pointer">হ্যাঁ, সরান</button>
          <button type="button" id="saved-confirm-no" class="px-3.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium cursor-pointer">বাতিল</button>
        </div>
      </div>

      ${
        savedPosts.length > 0
          ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">${savedPosts.map(renderArticleCard).join('')}</div>`
          : renderEmptyState(
              'এখনো কোনো প্রবন্ধ সংরক্ষণ করা হয়নি',
              'যেকোনো প্রবন্ধের বুকমার্ক আইকনে ক্লিক করে পরে পড়ার জন্য এখানে জমিয়ে রাখতে পারেন।',
              `<a href="/" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">প্রবন্ধ অন্বেষণ করুন</a>`,
            )
      }
    </div>
  `;
}

export function bindSavedPageEvents(rerender: () => void): void {
  const clearBtn = document.getElementById('saved-clear-btn');
  const confirmBar = document.getElementById('saved-confirm-bar');
  clearBtn?.addEventListener('click', () => confirmBar?.classList.remove('hidden'));
  document.getElementById('saved-confirm-no')?.addEventListener('click', () => confirmBar?.classList.add('hidden'));
  document.getElementById('saved-confirm-yes')?.addEventListener('click', () => {
    clearBookmarks();
    showToast('সংরক্ষিত তালিকা খালি করা হয়েছে।', 'info');
    rerender();
  });
}
