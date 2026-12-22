import {
  assignBookmarkToFolder,
  clearBookmarks,
  clearReadingHistory,
  createBookmarkFolder,
  getBookmarkFolders,
  getReadingHistory,
  getBookmarks,
  getCompletedPosts,
  getDb,
  getPublishedPosts,
} from '../services/dataStore';
import { renderArticleCard, renderEmptyState, showToast } from '../components/ui';
import { escapeHtml, toBnDigits, updateDocumentMeta } from '../utils/format';

export function renderSavedPage(): string {
  const { settings } = getDb();
  const savedIds = new Set(getBookmarks());
  const completedIds = new Set(getCompletedPosts());
  const publishedPosts = getPublishedPosts();
  const savedPosts = publishedPosts.filter((p) => savedIds.has(p.id));
  const folders = getBookmarkFolders();
  const folderByPost = new Map(folders.flatMap((folder) => folder.postIds.map((postId) => [postId, folder.id] as const)));
  const history = getReadingHistory(8).map((entry) => ({ ...entry, post: publishedPosts.find((post) => post.id === entry.postId) })).filter((entry) => entry.post);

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

      <section class="mb-8 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5" aria-label="পাঠ-ফোল্ডার">
        <div class="flex flex-wrap items-center gap-2 mb-4">
          <button type="button" data-saved-folder="all" aria-pressed="true" class="saved-folder-filter px-3 py-1.5 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-medium">সব (${toBnDigits(savedPosts.length)})</button>
          ${folders.map((folder) => '<button type="button" data-saved-folder="' + escapeHtml(folder.id) + '" aria-pressed="false" class="saved-folder-filter px-3 py-1.5 rounded-full border border-[var(--border-strong)] text-xs font-medium">' + escapeHtml(folder.name) + ' (' + toBnDigits(folder.postIds.filter((id) => savedIds.has(id)).length) + ')</button>').join('')}
        </div>
        <form id="saved-folder-create" class="flex flex-col sm:flex-row gap-2 max-w-lg">
          <label for="saved-folder-name" class="sr-only">নতুন ফোল্ডারের নাম</label>
          <input id="saved-folder-name" maxlength="32" placeholder="নতুন ফোল্ডারের নাম" class="min-w-0 flex-1 h-10 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-sm" />
          <button type="submit" class="h-10 px-4 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-semibold">ফোল্ডার তৈরি</button>
        </form>
      </section>
      <div id="saved-confirm-bar" class="hidden mb-6 p-4 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error-bg)] flex items-center justify-between gap-4 text-sm">
        <span class="text-[var(--text-primary)]">আপনি কি নিশ্চিতভাবে সব সংরক্ষিত প্রবন্ধ সরাতে চান?</span>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" id="saved-confirm-yes" class="px-3.5 py-1.5 rounded-lg bg-[var(--status-error)] text-white text-xs font-medium cursor-pointer">হ্যাঁ, সরান</button>
          <button type="button" id="saved-confirm-no" class="px-3.5 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-reading)] text-xs font-medium cursor-pointer">বাতিল</button>
        </div>
      </div>

      ${
        savedPosts.length > 0
          ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">${savedPosts.map((post) => '<div data-saved-item data-folder-id="' + escapeHtml(folderByPost.get(post.id) || 'later') + '"><div class="mb-3 flex items-center justify-between gap-2"><label for="saved-folder-' + escapeHtml(post.id) + '" class="text-xs text-[var(--text-muted)]">ফোল্ডার</label><select id="saved-folder-' + escapeHtml(post.id) + '" data-bookmark-folder="' + escapeHtml(post.id) + '" class="max-w-[55%] h-8 px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-reading)] text-xs">' + folders.map((folder) => '<option value="' + escapeHtml(folder.id) + '" ' + ((folderByPost.get(post.id) || 'later') === folder.id ? 'selected' : '') + '>' + escapeHtml(folder.name) + '</option>').join('') + '</select></div>' + renderArticleCard(post) + '</div>').join('')}</div>`
          : renderEmptyState(
              'এখনো কোনো প্রবন্ধ সংরক্ষণ করা হয়নি',
              'যেকোনো প্রবন্ধের বুকমার্ক আইকনে ক্লিক করে পরে পড়ার জন্য এখানে জমিয়ে রাখতে পারেন।',
              `<a href="/" data-link class="inline-flex px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-medium">প্রবন্ধ অন্বেষণ করুন</a>`,
            )
      }
      <section class="mt-14 pt-8 border-t border-[var(--border-hairline)]">
        <div class="flex items-center justify-between gap-3 mb-5">
          <div><p class="text-xs text-[var(--accent-text)] font-medium mb-1">আপনার পাঠ-অভ্যাস</p><h2 class="font-editorial text-xl font-bold text-[var(--text-primary)]">সাম্প্রতিক পড়া</h2></div>
          ${history.length ? '<button type="button" id="saved-history-clear" class="text-xs text-[var(--text-secondary)] underline underline-offset-4">ইতিহাস মুছুন</button>' : ''}
        </div>
        ${history.length ? '<ol class="space-y-3">' + history.map((entry) => '<li class="flex items-center justify-between gap-4 py-3 border-b border-[var(--border-hairline)]"><a href="/post/' + escapeHtml(entry.post!.slug) + '" data-link class="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)]">' + escapeHtml(entry.post!.title) + '</a><time class="text-xs text-[var(--text-muted)] shrink-0">' + new Date(entry.viewedAt).toLocaleDateString('bn-BD') + '</time></li>').join('') + '</ol>' : '<p class="text-sm text-[var(--text-muted)]">আপনি কোনো প্রবন্ধ খুললে এখানে সাম্প্রতিক পাঠের তালিকা দেখা যাবে।</p>'}
      </section>
    </div>
  `;
}

export function bindSavedPageEvents(rerender: () => void): void {
  const clearBtn = document.getElementById('saved-clear-btn');
  document.querySelectorAll<HTMLButtonElement>('[data-saved-folder]').forEach((button) => {
    button.addEventListener('click', () => {
      const folderId = button.dataset.savedFolder || 'all';
      document.querySelectorAll<HTMLElement>('[data-saved-item]').forEach((item) => item.classList.toggle('hidden', folderId !== 'all' && item.dataset.folderId !== folderId));
      document.querySelectorAll<HTMLButtonElement>('.saved-folder-filter').forEach((tab) => {
        const active = tab === button;
        tab.setAttribute('aria-pressed', String(active));
        tab.classList.toggle('bg-[var(--accent)]', active);
        tab.classList.toggle('text-[var(--bg-canvas)]', active);
      });
    });
  });
  document.getElementById('saved-folder-create')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('saved-folder-name') as HTMLInputElement | null;
    if (!input) return;
    if (!createBookmarkFolder(input.value)) { showToast('নামটি খালি অথবা আগে থেকেই আছে।', 'error'); return; }
    showToast('নতুন ফোল্ডার তৈরি হয়েছে।', 'success');
    rerender();
  });
  document.querySelectorAll<HTMLSelectElement>('[data-bookmark-folder]').forEach((select) => {
    select.addEventListener('change', () => {
      const postId = select.dataset.bookmarkFolder;
      if (!postId) return;
      assignBookmarkToFolder(postId, select.value);
      showToast('প্রবন্ধের ফোল্ডার বদলানো হয়েছে।', 'success');
      rerender();
    });
  });
  document.getElementById('saved-history-clear')?.addEventListener('click', () => {
    clearReadingHistory();
    showToast('পাঠের ইতিহাস মুছে ফেলা হয়েছে।', 'info');
    rerender();
  });
  const confirmBar = document.getElementById('saved-confirm-bar');
  clearBtn?.addEventListener('click', () => confirmBar?.classList.remove('hidden'));
  document.getElementById('saved-confirm-no')?.addEventListener('click', () => confirmBar?.classList.add('hidden'));
  document.getElementById('saved-confirm-yes')?.addEventListener('click', () => {
    clearBookmarks();
    showToast('সংরক্ষিত তালিকা খালি করা হয়েছে।', 'info');
    rerender();
  });
}
