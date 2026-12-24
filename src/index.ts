import { applyAccent, getDb, initializeRemoteData, toggleBookmark } from './services/dataStore';
import { applyReaderPrefs, syncThemeToggleToReaderPrefs } from './services/readerPrefs';
import { isAdminAuthenticated, restoreAdminSession } from './services/authService';
import { bindAnnouncementBar, bindShellEvents, renderAnnouncementBar, renderFooter, renderHeader } from './components/shell';
import { showToast } from './components/ui';
import { renderListenPage, bindListenPageEvents } from './pages/listen';
import { bindHomePageEvents, renderHomePage } from './pages/home';
import { bindWorldPageEvents, renderWorldPage } from './pages/world';
import {
  bindAllPillarsEvents,
  renderAllPillarsPage,
  renderPillarPage,
  renderTopicPage,
} from './pages/taxonomy';
import { bindSearchPageEvents, renderSearchPage } from './pages/search';
import {
  bindArticlePageEvents,
  disposeArticleListeners,
  renderArticlePage,
} from './pages/article';
import { bindSavedPageEvents, renderSavedPage } from './pages/saved';
import { bindProfilePageEvents, renderProfilePage } from './pages/profile';
import { renderArchivesPage } from './pages/archives';
import { renderListDetailPage, renderListsIndexPage } from './pages/lists';
import { renderWriterPage, renderWritersPage } from './pages/writers';
import {
  bindContactFormEvents,
  renderAboutPage,
  renderCustomPage,
  renderContactPage,
  renderContributePage,
  renderEditorialPolicyPage,
  renderNotFoundPage,
  renderPrivacyPage,
  renderTermsPage,
} from './pages/staticPages';
import {
  bindAdminDashboardEvents,
  bindAdminLoginEvents,
  renderAdminDashboard,
  renderAdminLoginPage,
} from './pages/admin';

const appRoot = document.getElementById('app') as HTMLElement;

let introDismissed = false;
let remoteInitError: string | null = null;

const splashEl = document.getElementById('porishor-intro');
const splashStart = performance.now();
const splashReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPLASH_MIN = splashReduced ? 600 : 2100;

function dismissPorishorIntro(): void {
  if (introDismissed || !splashEl) return;
  introDismissed = true;
  splashEl.classList.add('is-leaving');
  window.setTimeout(() => splashEl.remove(), splashReduced ? 160 : 500);
}

function scheduleSplashExit(): void {
  const remaining = Math.max(0, SPLASH_MIN - (performance.now() - splashStart));
  window.setTimeout(dismissPorishorIntro, remaining);
}

if (splashEl) {
  splashEl.addEventListener('click', dismissPorishorIntro);
  if (document.readyState === 'complete') scheduleSplashExit();
  else window.addEventListener('load', scheduleSplashExit, { once: true });
  window.setTimeout(dismissPorishorIntro, 3200);
}


const progressEl = document.getElementById('route-progress');
let progressTrickle: number | undefined;
let progressHide: number | undefined;
let progressStartedAt = 0;

function paintProgress(value: number, active: boolean): void {
  if (!progressEl) return;
  progressEl.classList.toggle('is-active', active);
  progressEl.style.transform = `scaleX(${Math.min(1, Math.max(0, value)).toFixed(4)})`;
}

function progressStart(): void {
  if (!progressEl) return;
  window.clearInterval(progressTrickle);
  window.clearTimeout(progressHide);
  progressEl.classList.remove('is-reading');
  progressStartedAt = performance.now();
  let value = 0.08;
  paintProgress(value, true);
  progressTrickle = window.setInterval(() => {
    value += (0.9 - value) * 0.18;
    paintProgress(value, true);
  }, 120);
}

function progressDone(): void {
  if (!progressEl) return;
  window.clearInterval(progressTrickle);
  // Routes render synchronously, so hold the bar briefly or the sweep is never seen.
  const elapsed = performance.now() - progressStartedAt;
  const finish = () => {
    paintProgress(1, true);
    progressHide = window.setTimeout(() => paintProgress(0, false), 200);
  };
  if (elapsed < 220) window.setTimeout(finish, 220 - elapsed);
  else finish();
}

const paintReadingProgress = (): void => {
  if (!progressEl) return;
  const body = document.getElementById('article-body-container');
  if (!body) return;
  const rect = body.getBoundingClientRect();
  const viewport = window.innerHeight;
  const scrollable = rect.height - viewport;
  // Articles shorter than the viewport have no scroll range of their own, so fall
  // back to how far the piece has travelled from bottom-aligned to top-aligned.
  const ratio = scrollable > 0
    ? -rect.top / scrollable
    : (viewport - rect.top) / Math.max(1, rect.height);
  window.clearInterval(progressTrickle);
  window.clearTimeout(progressHide);
  progressEl.classList.add('is-reading');
  paintProgress(ratio, ratio > 0.001);
};

let readingFrame = 0;
function updateReadingProgress(): void {
  if (readingFrame) return;
  readingFrame = window.requestAnimationFrame(() => {
    readingFrame = 0;
    paintReadingProgress();
  });
}

window.addEventListener('scroll', updateReadingProgress, { passive: true });
window.addEventListener('resize', updateReadingProgress, { passive: true });

function navigate(url: string, replace = false): void {
  if (replace) {
    window.history.replaceState({}, '', url);
  } else {
    window.history.pushState({}, '', url);
  }
  progressStart();
  renderRoute();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/** Route-level skeleton so a slow data load never shows a blank page. */
function renderAppSkeleton(): string {
  return `
    <div class="min-h-screen flex flex-col pt-16 bg-[var(--bg-canvas)]" aria-busy="true" aria-live="polite">
      <div class="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 animate-pulse">
        <div class="h-3 w-28 rounded bg-[var(--bg-surface)]"></div>
        <div class="mt-4 h-9 w-3/4 rounded bg-[var(--bg-surface)]"></div>
        <div class="mt-3 h-9 w-1/2 rounded bg-[var(--bg-surface)]"></div>
        <div class="mt-6 h-4 w-2/3 rounded bg-[var(--bg-surface)]"></div>
        <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          ${Array.from({ length: 6 })
            .map(
              () => `
            <div class="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
              <div class="aspect-[16/10] bg-[var(--bg-surface)]"></div>
              <div class="p-4 space-y-2">
                <div class="h-3 w-20 rounded bg-[var(--bg-surface)]"></div>
                <div class="h-4 w-full rounded bg-[var(--bg-surface)]"></div>
                <div class="h-4 w-4/5 rounded bg-[var(--bg-surface)]"></div>
              </div>
            </div>`,
            )
            .join('')}
        </div>
      </div>
      <span class="sr-only">লোড হচ্ছে…</span>
    </div>`;
}

/** Last-resort boundary: a render crash shows a Bengali retry card instead of a blank page. */
function renderRouteError(error: unknown): void {
  console.error('Porishor route render failed:', error);
  appRoot.innerHTML = `
    <main class="min-h-screen flex items-center justify-center px-5 py-16 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <section class="max-w-lg w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-7 text-center">
        <div class="mx-auto mb-4 w-12 h-12 rounded-full bg-[var(--status-error-bg)] text-[var(--status-error)] flex items-center justify-center">!</div>
        <h1 class="font-editorial text-2xl font-bold mb-2">পাতাটি দেখানো যাচ্ছে না</h1>
        <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">কিছু একটা ভুল হয়েছে। পাতা আবার লোড করলে সাধারণত ঠিক হয়ে যায়।</p>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <button id="route-error-retry" type="button" class="rounded-full px-5 py-2.5 bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold cursor-pointer">আবার চেষ্টা করুন</button>
          <a href="/" data-link class="rounded-full px-5 py-2.5 border border-[var(--border-strong)] text-sm font-semibold">মূলপাতায় যান</a>
        </div>
      </section>
    </main>`;
  document.getElementById('route-error-retry')?.addEventListener('click', () => renderRoute());
}

function renderRoute(): void {
  try {
    renderRouteInner();
  } catch (error) {
    renderRouteError(error);
  }
}

function renderRouteInner(): void {
  disposeArticleListeners();
  if (remoteInitError) {
    appRoot.innerHTML = `
      <main class="min-h-screen flex items-center justify-center px-5 py-16 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <section class="max-w-lg w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-7 text-center shadow-xl">
          <div class="mx-auto mb-4 w-12 h-12 rounded-full bg-[var(--status-warn-bg)] text-[var(--status-warn)] flex items-center justify-center">!</div>
          <h1 class="font-editorial text-2xl font-bold mb-2">ডেটা লোড করা যায়নি</h1>
          <p class="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">পরিসরের মূল ডেটাবেস থেকে তথ্য আনা যাচ্ছে না। ভুল বা পুরোনো নমুনা তথ্য দেখানো হচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।</p>
          <button id="retry-remote-init" type="button" class="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold">আবার চেষ্টা করুন</button>
        </section>
      </main>`;
    document.getElementById('retry-remote-init')?.addEventListener('click', async (event) => {
      const button = event.currentTarget as HTMLButtonElement;
      button.disabled = true;
      button.textContent = 'লোড হচ্ছে…';
      try {
        await initializeRemoteData();
        remoteInitError = null;
      } catch (error) {
        console.error('Porishor remote data retry failed:', error);
        remoteInitError = 'ডেটাবেস সংযোগ ব্যর্থ হয়েছে।';
      }
      renderRoute();
    });
    return;
  }
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  let contentHtml = '';
  let afterMount: (() => void) | null = null;

  if (pathname === '/') {
    contentHtml = renderHomePage();
    afterMount = () => bindHomePageEvents();
  } else if (pathname === '/world') {
    contentHtml = renderWorldPage(params);
    afterMount = () => bindWorldPageEvents(navigate, params);
  } else if (pathname === '/pillars') {
    contentHtml = renderAllPillarsPage();
    afterMount = () => bindAllPillarsEvents(navigate);
  } else if (pathname.startsWith('/pillar/')) {
    const slug = decodeURIComponent(pathname.slice('/pillar/'.length));
    contentHtml = renderPillarPage(slug, params);
  } else if (pathname.startsWith('/topic/')) {
    const slug = decodeURIComponent(pathname.slice('/topic/'.length));
    contentHtml = renderTopicPage(slug, params);
  } else if (pathname === '/search') {
    contentHtml = renderSearchPage(params);
    afterMount = () => bindSearchPageEvents(navigate);
  } else if (pathname.startsWith('/post/')) {
    const slug = decodeURIComponent(pathname.slice('/post/'.length));
    contentHtml = renderArticlePage(slug);
    afterMount = () => bindArticlePageEvents(slug);
  } else if (pathname === '/lists' || pathname === '/collections') {
    contentHtml = renderListsIndexPage();
  } else if (pathname.startsWith('/lists/') || pathname.startsWith('/collections/')) {
    const basePath = pathname.startsWith('/collections/') ? '/collections/' : '/lists/';
    const slug = decodeURIComponent(pathname.slice(basePath.length));
    contentHtml = renderListDetailPage(slug);
  } else if (pathname === '/listen') {
    contentHtml = renderListenPage(params);
    afterMount = () => bindListenPageEvents(params);
  } else if (pathname === '/writers') {
    contentHtml = renderWritersPage();
  } else if (pathname.startsWith('/writer/')) {
    const name = decodeURIComponent(pathname.slice('/writer/'.length));
    contentHtml = renderWriterPage(name, params);
  } else if (pathname === '/archives') {
    contentHtml = renderArchivesPage(params);
  } else if (pathname === '/profile') {
    contentHtml = renderProfilePage(params);
    afterMount = () => bindProfilePageEvents();
  } else if (pathname === '/saved') {
    contentHtml = renderSavedPage();
    afterMount = () => bindSavedPageEvents(renderRoute);
  } else if (pathname === '/about') {
    contentHtml = renderAboutPage();
  } else if (pathname === '/contact') {
    contentHtml = renderContactPage();
    afterMount = () => bindContactFormEvents();
  } else if (pathname === '/editorial-policy') {
    contentHtml = renderEditorialPolicyPage();
  } else if (pathname === '/contribute') {
    contentHtml = renderContributePage();
  } else if (pathname === '/privacy') {
    contentHtml = renderPrivacyPage();
  } else if (pathname === '/terms') {
    contentHtml = renderTermsPage();
  } else if (pathname.startsWith('/p/')) {
    const slug = decodeURIComponent(pathname.slice('/p/'.length));
    contentHtml = renderCustomPage(slug);
  } else if (pathname === '/admin/login') {
    if (isAdminAuthenticated()) {
      navigate('/admin', true);
      return;
    }
    contentHtml = renderAdminLoginPage();
    afterMount = () => bindAdminLoginEvents(navigate);
  } else if (pathname === '/admin' || pathname === '/admin/dashboard' || pathname.startsWith('/admin/')) {
    // Only the owner account may open the CMS; everyone else lands back home.
    if (!isAdminAuthenticated()) {
      navigate('/', true);
      return;
    }
    contentHtml = renderAdminDashboard();
    afterMount = () => bindAdminDashboardEvents(renderRoute, navigate);
  } else {
    contentHtml = renderNotFoundPage();
  }

  appRoot.innerHTML = `
    <div class="min-h-screen flex flex-col pt-16">
      ${renderHeader(pathname)}
      <main id="main-content" class="flex-1">
        ${renderAnnouncementBar()}
        ${contentHtml}
      </main>
      ${renderFooter()}
    </div>
  `;

  progressDone();
  updateReadingProgress();
  bindAnnouncementBar();

  bindShellEvents(() => {
    const next = syncThemeToggleToReaderPrefs();
    showToast(next === 'dark' ? 'ডার্ক থিম সক্রিয় হয়েছে।' : 'পেপার থিম সক্রিয় হয়েছে।', 'info');
    renderRoute();
  }, navigate);

  // Global SPA link interception & bookmark toggles
  appRoot.querySelectorAll<HTMLAnchorElement>('a[data-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const href = a.getAttribute('href');
      if (!href || !href.startsWith('/')) return;
      e.preventDefault();
      navigate(href);
    });
  });

  appRoot.querySelectorAll<HTMLButtonElement>('[data-bookmark-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const postId = btn.dataset.bookmarkToggle;
      if (!postId) return;
      const saved = toggleBookmark(postId);
      showToast(saved ? 'পরে পড়ার জন্য সংরক্ষিত হয়েছে।' : 'সংরক্ষিত তালিকা থেকে সরানো হয়েছে।', 'success');
      renderRoute();
    });
  });

  // Delegate clicks on dynamically injected cards (e.g., homepage live filtering)
  afterMount?.();
}

// Event delegation for dynamically rendered cards inside homepage grid
appRoot.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const bookmarkBtn = target.closest('[data-bookmark-toggle]') as HTMLButtonElement | null;
  if (bookmarkBtn && bookmarkBtn.closest('#home-articles-grid')) {
    e.preventDefault();
    e.stopPropagation();
    const postId = bookmarkBtn.dataset.bookmarkToggle;
    if (postId) {
      const saved = toggleBookmark(postId);
      showToast(saved ? 'পরে পড়ার জন্য সংরক্ষিত হয়েছে।' : 'সংরক্ষিত তালিকা থেকে সরানো হয়েছে।', 'success');
      renderRoute();
    }
    return;
  }

  const link = target.closest('a[data-link]') as HTMLAnchorElement | null;
  if (link && link.closest('#home-articles-grid')) {
    e.preventDefault();
    const href = link.getAttribute('href');
    if (href && href.startsWith('/')) navigate(href);
  }
});

// Keyboard shortcut: "/" or Cmd/Ctrl+K jumps to Search page
document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement)?.tagName;
  const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    navigate('/search');
    setTimeout(() => (document.getElementById('sp-q') as HTMLInputElement | null)?.focus(), 50);
  } else if (e.key === '/' && !isTyping && window.location.pathname !== '/search') {
    e.preventDefault();
    navigate('/search');
    setTimeout(() => (document.getElementById('sp-q') as HTMLInputElement | null)?.focus(), 50);
  }
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Porishor unhandled rejection:', event.reason);
  showToast('কিছু একটা ভুল হয়েছে — আবার চেষ্টা করুন।', 'error');
});

window.addEventListener('popstate', () => renderRoute());

// /profile and /saved render differently once signed in, so redraw them in place.
document.addEventListener('porishor:auth-changed', () => {
  const path = window.location.pathname;
  if (path === '/profile' || path === '/saved') renderRoute();
});

document.addEventListener('DOMContentLoaded', async () => {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Porishor offline support could not start:', error));
  }
  // Google sign-in is gone; drop the leftovers so an old token cannot linger.
  try {
    localStorage.removeItem('porishor_google_reader_session_v1');
    sessionStorage.removeItem('porishor_google_provider_v1');
  } catch {}
  // Paint the skeleton before the network work so the first frame is never blank.
  appRoot.innerHTML = renderAppSkeleton();
  // Restore a Supabase Auth session first so RLS-aware CMS data can be loaded.
  await restoreAdminSession();
  try {
    await initializeRemoteData();
    remoteInitError = null;
  } catch (error) {
    console.error('Porishor remote data initialization failed:', error);
    remoteInitError = 'ডেটাবেস সংযোগ ব্যর্থ হয়েছে।';
  }
  const db = getDb();
  applyAccent(db.settings.accentPreset);
  applyReaderPrefs();
  renderRoute();
});
