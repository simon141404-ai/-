/**
 * Reader profile page: identity, reading preferences, own comments and the
 * newsletter switch for the signed-in address.
 */

import { icons } from '../components/icons';
import { showToast } from '../components/ui';
import { escapeHtml, formatDhakaDate, toBnDigits } from '../utils/format';
import { loadMyComments, loadReaderProfile, saveReaderProfile } from '../services/comments';
import {
  DARK_THEME_OPTIONS,
  LIGHT_THEME_OPTIONS,
  READER_FONT_OPTIONS,
  READER_LINE_HEIGHT_OPTIONS,
  getReaderInitial,
  getReaderPrefs,
  getSignedInReader,
  saveReaderPrefs,
} from '../services/readerPrefs';
import { subscribeNewsletter } from '../services/newsletter';
import { clearReadingHistory, getDb, getReadingHistory } from '../services/dataStore';

interface MyComment {
  id: string;
  body: string;
  status?: string;
  createdAt: string;
  postSlug?: string;
  postTitle?: string;
}

const TABS = [
  { id: 'profile', label: 'প্রোফাইল' },
  { id: 'preferences', label: 'পছন্দসমূহ' },
  { id: 'comments', label: 'আমার মন্তব্য' },
  { id: 'history', label: 'পড়ার ইতিহাস' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function renderSignedOut(): string {
  return `
    <main class="max-w-3xl mx-auto px-4 sm:px-6 py-20">
      <div class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-8 text-center">
        <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">${icons.user('w-5 h-5')}</div>
        <h1 class="font-editorial text-2xl font-semibold text-[var(--text-primary)]">প্রোফাইল দেখতে সাইন-ইন করুন</h1>
        <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
          আপনার নাম, পছন্দের পড়ার সেটিংস আর মন্তব্যগুলো এক জায়গায় রাখতে ইমেইল কোড দিয়ে প্রবেশ করুন।
        </p>
        <button type="button" data-profile-signin class="mt-6 inline-flex h-10 items-center justify-center rounded-full bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--bg-canvas)] cursor-pointer">
          সাইন-ইন করুন
        </button>
      </div>
    </main>`;
}

export function renderProfilePage(params: URLSearchParams): string {
  const reader = getSignedInReader();
  if (!reader) return renderSignedOut();

  const activeTab: TabId = (TABS.find((tab) => tab.id === params.get('tab'))?.id || 'profile') as TabId;
  const prefs = getReaderPrefs();
  const initial = getReaderInitial(reader);

  return `
    <main class="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <header class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-4">
          <span data-profile-avatar class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-bold text-[var(--bg-canvas)]">${escapeHtml(initial)}</span>
          <div class="min-w-0">
            <h1 data-profile-name class="font-editorial text-2xl font-semibold leading-tight text-[var(--text-primary)]">${escapeHtml(reader.name)}</h1>
            <p class="truncate text-[13px] text-[var(--text-secondary)]">${escapeHtml(reader.email)}</p>
          </div>
        </div>
        <a href="/saved" data-link class="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-4 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-text)]">
          ${icons.bookmark('w-3.5 h-3.5')} সংরক্ষিত লেখা
        </a>
      </header>

      <nav class="mt-7 flex gap-1 overflow-x-auto border-b border-[var(--border-hairline)]" aria-label="প্রোফাইল অংশ">
        ${TABS.map(
          (tab) => `
          <a
            href="/profile?tab=${tab.id}"
            data-link
            data-profile-tab="${tab.id}"
            aria-current="${activeTab === tab.id ? 'page' : 'false'}"
            class="shrink-0 border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-[var(--accent)] text-[var(--accent-text)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }"
          >${tab.label}</a>`,
        ).join('')}
      </nav>

      ${
        activeTab === 'profile'
          ? `
        <section class="mt-6 grid gap-5 md:grid-cols-2">
          <form id="profile-form" class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
            <h2 class="text-sm font-semibold text-[var(--text-primary)]">প্রোফাইল তথ্য</h2>
            <p class="mt-1 text-[11.5px] leading-relaxed text-[var(--text-muted)]">মন্তব্যে এই নামটাই দেখা যাবে।</p>
            <label for="profile-name" class="mt-4 block text-[11px] font-medium text-[var(--text-muted)]">প্রদর্শিত নাম</label>
            <input id="profile-name" name="displayName" type="text" maxlength="60" value="${escapeHtml(reader.name)}"
              class="mt-1 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
            <label for="profile-avatar" class="mt-3 block text-[11px] font-medium text-[var(--text-muted)]">ছবির লিংক (ঐচ্ছিক)</label>
            <input id="profile-avatar" name="avatarUrl" type="url" placeholder="https://…" value=""
              class="mt-1 h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]" />
            <p id="profile-status" role="status" aria-live="polite" class="mt-2 hidden text-[11.5px] font-medium"></p>
            <button type="submit" class="mt-4 inline-flex h-9 items-center justify-center rounded-full bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--bg-canvas)] cursor-pointer">সংরক্ষণ করুন</button>
          </form>

          <div class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
            <h2 class="text-sm font-semibold text-[var(--text-primary)]">নিউজলেটার</h2>
            <p class="mt-1 text-[11.5px] leading-relaxed text-[var(--text-muted)]">নতুন লেখা প্রকাশিত হলে ইমেইলে জানানো হবে।</p>
            <div class="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <span class="text-[12.5px] text-[var(--text-secondary)]">${escapeHtml(reader.email)}</span>
              <button type="button" data-profile-newsletter class="h-8 shrink-0 rounded-full border border-[var(--border-strong)] px-3 text-[11.5px] font-semibold text-[var(--accent-text)] cursor-pointer">চালু করুন</button>
            </div>
            <p id="profile-newsletter-status" role="status" aria-live="polite" class="mt-2 hidden text-[11.5px] font-medium"></p>
            <a href="/profile?tab=preferences" data-link class="mt-4 inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--accent-text)] hover:underline">পড়ার সেটিংস বদলান ${icons.arrowRight('w-3 h-3')}</a>
          </div>
        </section>`
          : ''
      }

      ${
        activeTab === 'preferences'
          ? `
        <section class="mt-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
          <h2 class="text-sm font-semibold text-[var(--text-primary)]">পড়ার পছন্দ</h2>
          <p class="mt-1 text-[11.5px] leading-relaxed text-[var(--text-muted)]">এই সেটিংস এই ডিভাইসে সংরক্ষিত থাকবে এবং সঙ্গে সঙ্গে প্রযোজ্য হবে।</p>

          <p class="mt-5 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">থিম</p>
          <div class="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-7">
            ${[...LIGHT_THEME_OPTIONS, ...DARK_THEME_OPTIONS]
              .map(
                (opt) => `
              <button type="button" data-profile-theme="${escapeHtml(opt.id)}" aria-pressed="${prefs.theme === opt.id ? 'true' : 'false'}"
                class="flex flex-col items-center gap-1 rounded-lg px-0.5 py-1.5 ${prefs.theme === opt.id ? 'ring-2 ring-[#1B5E43]' : 'ring-1 ring-[var(--border-hairline)]'} cursor-pointer">
                <span class="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold" style="background:${opt.swatchBg}; color:${opt.swatchText};">অ</span>
                <span class="w-full truncate text-center text-[9px] text-[var(--text-secondary)]">${escapeHtml(opt.label)}</span>
              </button>`,
              )
              .join('')}
          </div>

          <p class="mt-5 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">লেখার ফন্ট</p>
          <div class="mt-2 grid grid-cols-2 gap-2">
            ${READER_FONT_OPTIONS.map(
              (font) => `
              <button type="button" data-profile-font="${escapeHtml(font.id)}" aria-pressed="${prefs.font === font.id ? 'true' : 'false'}"
                style="font-family:${font.stack}"
                class="rounded-xl border px-3 py-2.5 text-left ${prefs.font === font.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)]'} cursor-pointer">
                <span class="block text-[10px] text-[var(--text-muted)]">${escapeHtml(font.label)}</span>
                <span class="mt-0.5 block truncate text-[13px] text-[var(--text-primary)]">পড়তে আরাম লাগুক</span>
              </button>`,
            ).join('')}
          </div>

          <p class="mt-5 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">লেখার আকার — ${toBnDigits(prefs.sizePct)}%</p>
          <input type="range" min="85" max="140" step="5" value="${prefs.sizePct}" data-profile-size
            aria-label="লেখার আকার" class="mt-2 w-full accent-[var(--accent)]" />

          <p class="mt-5 text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)]">লাইন স্পেসিং</p>
          <div class="mt-2 grid grid-cols-3 gap-2">
            ${READER_LINE_HEIGHT_OPTIONS.map(
              (option) => `
              <button type="button" data-profile-lh="${escapeHtml(option.id)}" aria-pressed="${prefs.lineHeight === option.id ? 'true' : 'false'}"
                class="h-9 rounded-xl border text-[11.5px] font-medium ${prefs.lineHeight === option.id ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]' : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'} cursor-pointer">${escapeHtml(option.label)}</button>`,
            ).join('')}
          </div>
        </section>`
          : ''
      }

      ${
        activeTab === 'comments'
          ? `
        <section class="mt-6">
          <div id="profile-comments" class="space-y-3" aria-live="polite">
            <p class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 text-center text-[12.5px] text-[var(--text-muted)]">মন্তব্য লোড হচ্ছে…</p>
          </div>
        </section>`
          : ''
      }

      ${
        activeTab === 'history'
          ? `
        <section class="mt-6">
          <div class="mb-3 flex items-center justify-between gap-3">
            <p class="text-[12.5px] text-[var(--text-muted)]">এই ব্রাউজারে যেসব লেখা পড়েছেন, নতুনগুলো আগে।</p>
            <button type="button" data-clear-history class="h-8 shrink-0 rounded-full border border-[var(--border-strong)] px-3.5 text-[11.5px] font-semibold text-[var(--text-secondary)] hover:border-[var(--status-error)] hover:text-[var(--status-error)] cursor-pointer">ইতিহাস মুছুন</button>
          </div>
          <div id="profile-history" class="space-y-3" aria-live="polite">
            ${renderReadingHistory()}
          </div>
        </section>`
          : ''
      }
    </main>`;
}

/** Reading history rows; ids are resolved against the live database. */
function renderReadingHistory(): string {
  const entries = getReadingHistory(30);
  if (entries.length === 0) {
    return `<p class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-6 text-center text-[12.5px] text-[var(--text-muted)]">এখনো কোনো লেখা পড়া হয়নি। কোনো প্রবন্ধ খুললে সেটি এখানে জমা হবে।</p>`;
  }
  const posts = getDb().posts;
  const rows = entries
    .map((entry) => {
      const post = posts.find((item) => item.id === entry.postId);
      if (!post) return '';
      return `
        <article class="flex items-start gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-4">
          <span class="mt-0.5 shrink-0 text-[var(--text-muted)]">${icons.bookOpen('w-4 h-4')}</span>
          <div class="min-w-0 flex-1">
            <a href="/post/${encodeURIComponent(post.slug)}" data-link class="block text-[13.5px] font-semibold leading-snug text-[var(--text-primary)] hover:text-[var(--accent-text)]">${escapeHtml(post.title)}</a>
            <p class="mt-1 text-[11px] text-[var(--text-muted)]">${escapeHtml(post.authorName)} · ${escapeHtml(formatDhakaDate(entry.viewedAt))}</p>
          </div>
        </article>`;
    })
    .filter(Boolean);
  if (rows.length === 0) {
    return `<p class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-6 text-center text-[12.5px] text-[var(--text-muted)]">এই লেখাগুলো আর সাইটে নেই।</p>`;
  }
  return rows.join('');
}

function renderMyComment(comment: MyComment): string {
  const badge =
    comment.status === 'pending'
      ? '<span class="rounded-full bg-[var(--status-warn-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--status-warn)]">অনুমোদনের অপেক্ষায়</span>'
      : comment.status === 'rejected'
        ? '<span class="rounded-full bg-[var(--status-error-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--status-error)]">প্রকাশ করা হয়নি</span>'
        : '';
  const link = comment.postSlug
    ? `<a href="/post/${encodeURIComponent(comment.postSlug)}" data-link class="text-[12px] font-medium text-[var(--accent-text)] hover:underline">${escapeHtml(comment.postTitle || 'লেখাটি পড়ুন')}</a>`
    : '';
  return `
    <article class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-4">
      <div class="flex items-center justify-between gap-2">
        <time class="text-[11px] text-[var(--text-muted)]" datetime="${escapeHtml(comment.createdAt)}">${escapeHtml(formatDhakaDate(comment.createdAt))}</time>
        ${badge}
      </div>
      <p class="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--text-primary)]">${escapeHtml(comment.body)}</p>
      <div class="mt-2.5 flex items-center gap-3">
        ${link}
        <button type="button" data-delete-comment="${escapeHtml(comment.id)}" class="ml-auto text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer">মুছুন</button>
      </div>
    </article>`;
}

export function bindProfilePageEvents(): void {
  const reader = getSignedInReader();

  document.querySelector('[data-profile-signin]')?.addEventListener('click', () => {
    document.getElementById('nav-auth-btn')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  if (!reader) return;

  const form = document.getElementById('profile-form') as HTMLFormElement | null;
  const status = document.getElementById('profile-status');
  const avatarInput = document.getElementById('profile-avatar') as HTMLInputElement | null;

  // Best effort: a missing /api/profile (e.g. `vite dev`) must not surface as an
  // unhandled rejection, so the chain always ends in a catch.
  void loadReaderProfile()
    .catch(() => null)
    .then((profile) => {
      if (!profile) return;
      const nameInput = document.getElementById('profile-name') as HTMLInputElement | null;
      if (nameInput && !nameInput.value.trim()) nameInput.value = profile.displayName;
      if (avatarInput) avatarInput.value = profile.avatarUrl;
      if (profile.avatarUrl) {
        const avatar = document.querySelector<HTMLElement>('[data-profile-avatar]');
        if (avatar) {
          avatar.innerHTML = `<img src="${escapeHtml(profile.avatarUrl)}" alt="" class="h-14 w-14 rounded-full object-cover" />`;
          avatar.classList.remove('bg-[var(--accent)]', 'text-[var(--bg-canvas)]');
        }
      }
    });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const nameInput = document.getElementById('profile-name') as HTMLInputElement | null;
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!nameInput) return;
    if (submit) { submit.disabled = true; submit.textContent = 'সংরক্ষণ হচ্ছে…'; }
    try {
      await saveReaderProfile({
        displayName: nameInput.value,
        avatarUrl: avatarInput?.value || '',
      });
      document.querySelectorAll<HTMLElement>('[data-profile-name]').forEach((el) => { el.textContent = nameInput.value.trim(); });
      if (status) {
        status.className = 'mt-2 text-[11.5px] font-medium text-[var(--status-success)]';
        status.textContent = 'প্রোফাইল সংরক্ষিত হয়েছে।';
      }
      showToast('প্রোফাইল সংরক্ষিত হয়েছে।', 'success');
    } catch (error) {
      if (status) {
        status.className = 'mt-2 text-[11.5px] font-medium text-[var(--status-error)]';
        status.textContent = error instanceof Error ? error.message : 'সংরক্ষণ করা যায়নি।';
      }
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = 'সংরক্ষণ করুন'; }
    }
  });

  const newsletterBtn = document.querySelector<HTMLButtonElement>('[data-profile-newsletter]');
  const newsletterStatus = document.getElementById('profile-newsletter-status');
  newsletterBtn?.addEventListener('click', async () => {
    newsletterBtn.disabled = true;
    const original = newsletterBtn.textContent;
    newsletterBtn.textContent = 'যোগ হচ্ছে…';
    try {
      const result = await subscribeNewsletter(reader.email, 'homepage');
      const ok = result.code === 'subscribed' || result.code === 'reactivated';
      if (newsletterStatus) {
        newsletterStatus.className = `mt-2 text-[11.5px] font-medium ${ok ? 'text-[var(--status-success)]' : 'text-[var(--accent-text)]'}`;
        newsletterStatus.textContent = result.message;
      }
      if (ok) newsletterBtn.textContent = 'চালু আছে';
    } catch (error) {
      if (newsletterStatus) {
        newsletterStatus.className = 'mt-2 text-[11.5px] font-medium text-[var(--status-error)]';
        newsletterStatus.textContent = error instanceof Error ? error.message : 'যোগ করা যায়নি।';
      }
      newsletterBtn.textContent = original;
    } finally {
      newsletterBtn.disabled = false;
    }
  });

  document.querySelectorAll<HTMLElement>('[data-profile-theme]').forEach((button) => {
    button.addEventListener('click', () => {
      const theme = button.dataset.profileTheme as Parameters<typeof saveReaderPrefs>[0]['theme'];
      if (!theme) return;
      saveReaderPrefs({ theme });
      document.querySelectorAll<HTMLElement>('[data-profile-theme]').forEach((el) => {
        const active = el === button;
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
        el.classList.toggle('ring-2', active);
        el.classList.toggle('ring-[#1B5E43]', active);
        el.classList.toggle('ring-1', !active);
        el.classList.toggle('ring-[var(--border-hairline)]', !active);
      });
    });
  });

  document.querySelectorAll<HTMLElement>('[data-profile-font]').forEach((button) => {
    button.addEventListener('click', () => {
      const font = button.dataset.profileFont as Parameters<typeof saveReaderPrefs>[0]['font'];
      if (!font) return;
      saveReaderPrefs({ font });
      document.querySelectorAll<HTMLElement>('[data-profile-font]').forEach((el) => {
        const active = el === button;
        el.classList.toggle('border-[var(--accent)]', active);
        el.classList.toggle('bg-[var(--accent-soft)]', active);
        el.classList.toggle('border-[var(--border-hairline)]', !active);
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  });

  document.querySelector<HTMLInputElement>('[data-profile-size]')?.addEventListener('input', (event) => {
    const input = event.currentTarget as HTMLInputElement;
    saveReaderPrefs({ sizePct: Number(input.value) });
  });

  document.querySelectorAll<HTMLElement>('[data-profile-lh]').forEach((button) => {
    button.addEventListener('click', () => {
      const lineHeight = button.dataset.profileLh as Parameters<typeof saveReaderPrefs>[0]['lineHeight'];
      if (!lineHeight) return;
      saveReaderPrefs({ lineHeight });
      document.querySelectorAll<HTMLElement>('[data-profile-lh]').forEach((el) => {
        const active = el === button;
        el.classList.toggle('border-[var(--accent)]', active);
        el.classList.toggle('bg-[var(--accent-soft)]', active);
        el.classList.toggle('text-[var(--accent-text)]', active);
        el.classList.toggle('border-[var(--border-hairline)]', !active);
        el.classList.toggle('text-[var(--text-secondary)]', !active);
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    });
  });

  const historyHost = document.getElementById('profile-history');
  document.querySelector('[data-clear-history]')?.addEventListener('click', () => {
    clearReadingHistory();
    if (historyHost) historyHost.innerHTML = renderReadingHistory();
    showToast('পড়ার ইতিহাস মুছে ফেলা হয়েছে।', 'success');
  });

  const commentsHost = document.getElementById('profile-comments');
  if (commentsHost) {
    void loadMyComments()
      .then((comments) => {
        if (!comments.length) {
          commentsHost.innerHTML = `<p class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-6 text-center text-[12.5px] text-[var(--text-muted)]">এখনো কোনো মন্তব্য করেননি। লেখার নিচে মন্তব্য লিখে শুরু করুন।</p>`;
          return;
        }
        commentsHost.innerHTML = comments.map((comment) => renderMyComment(comment as MyComment)).join('');
        commentsHost.querySelectorAll<HTMLElement>('[data-delete-comment]').forEach((button) => {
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
      })
      .catch(() => {
        commentsHost.innerHTML = `<p class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-6 text-center text-[12.5px] text-[var(--text-muted)]">মন্তব্য লোড করা যায়নি।</p>`;
      });
  }
}
