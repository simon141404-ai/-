import { getDb } from '../services/dataStore';
import {
  startAudioReading,
  pauseAudioReading,
  resumeAudioReading,
  stopAudioReading,
  setAudioReadingRate,
  getAudioReadingVoices,
  setAudioReadingVoice,
} from '../services/audioReader';
import { READING_LISTS, getReadingListBySlug } from '../data/readingLists';
import { escapeHtml, formatDhakaDate, toBnDigits, updateDocumentMeta } from '../utils/format';

const AUDIO_PROGRESS_KEY = 'porishor_audio_progress_v1';
const AUDIO_RATE_KEY = 'porishor_audio_rate_v1';

type AudioProgressMap = Record<string, number>;

function getAudioQueue(params: URLSearchParams): { queue: ReturnType<typeof getDb>['posts']; series: ReturnType<typeof getReadingListBySlug> } {
  const db = getDb();
  const series = getReadingListBySlug(params.get('series') || '');
  const published = db.posts.filter((post) => post.status === 'published');
  const bySlug = new Map(published.map((post) => [post.slug, post]));
  const queue = series
    ? series.postSlugs.map((slug) => bySlug.get(slug)).filter((post): post is NonNullable<typeof post> => Boolean(post))
    : published.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  return { queue, series };
}

function readAudioProgress(): AudioProgressMap {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_PROGRESS_KEY) || '{}') as AudioProgressMap;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '০:০০';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  const value = hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
  return toBnDigits(value);
}

function renderSeriesCards(): string {
  const publishedSlugs = new Set(getDb().posts.filter((post) => post.status === 'published').map((post) => post.slug));
  return READING_LISTS.map((series) => {
    const episodes = series.postSlugs.filter((slug) => publishedSlugs.has(slug));
    const minutes = getDb().posts
      .filter((post) => episodes.includes(post.slug))
      .reduce((sum, post) => sum + post.readingMinutes, 0);
    return `
      <a href="/listen?series=${encodeURIComponent(series.slug)}" data-link class="group flex flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5 hover:border-[var(--border-strong)] transition-colors">
        <span class="text-[11px] font-semibold tracking-wide text-[var(--accent-text)] mb-2">${escapeHtml(series.kickerBn)}</span>
        <h2 class="font-editorial text-xl font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">${escapeHtml(series.titleBn)}</h2>
        <p class="text-sm text-[var(--text-secondary)] leading-relaxed mt-2 line-clamp-3">${escapeHtml(series.descriptionBn)}</p>
        <span class="mt-4 pt-3 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">${toBnDigits(episodes.length)} পর্ব · প্রায় ${toBnDigits(minutes)} মিনিট</span>
      </a>
    `;
  }).join('');
}

export function renderListenPage(params = new URLSearchParams()): string {
  const { queue, series } = getAudioQueue(params);
  const cardPosts = series ? queue : [...queue].reverse();
  const totalMinutes = queue.reduce((sum, post) => sum + post.readingMinutes, 0);
  const title = series?.titleBn || 'অডিও পাঠাগার';

  updateDocumentMeta({
    title: `${title} — পরিসর`,
    description: series?.descriptionBn || 'পরিসরের বাংলা অডিও প্রবন্ধ, ধারাবাহিক পাঠ ও পডকাস্ট শুনুন।',
  });

  const episodeCards = cardPosts.map((post) => {
    const index = queue.findIndex((item) => item.id === post.id);
    const episodeNo = index + 1;
    return `
      <article class="flex items-center gap-3 sm:gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-4 py-3.5 transition-colors hover:border-[var(--border-strong)]" data-episode-card="${index}">
        <span class="w-8 shrink-0 text-center font-mono text-xs tabular-nums text-[var(--text-muted)]">${toBnDigits(String(episodeNo).padStart(2, '0'))}</span>
        <div class="min-w-0 flex-1">
          <h3 class="font-editorial font-semibold text-[var(--text-primary)] leading-snug">${escapeHtml(post.title)}</h3>
          <p class="mt-1 text-[11px] text-[var(--text-muted)]">${escapeHtml(post.authorName)} · ${escapeHtml(formatDhakaDate(post.publishedAt))} · ${toBnDigits(post.readingMinutes)} মিনিট</p>
          <p class="text-[11px] mt-1 text-[var(--text-muted)]">${post.audioUrl ? 'আপলোড করা অডিও' : 'ডিভাইসের বাংলা ভয়েস'}</p>
        </div>
        <button type="button" data-play-index="${index}" aria-label="${escapeHtml(post.title)} চালান" class="w-10 h-10 shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] inline-flex items-center justify-center hover:bg-[var(--accent)] hover:text-[var(--bg-canvas)] transition-colors">▶</button>
      </article>
    `;
  }).join('');

  return `
    <div class="page-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 lg:py-12">
      <nav aria-label="অবস্থান নির্দেশক" class="text-xs text-[var(--text-muted)] mb-6 flex items-center gap-2">
        <a href="/listen" data-link class="hover:text-[var(--accent-text)]">অডিও পাঠাগার</a>
        ${series ? `<span aria-hidden="true">/</span><span class="text-[var(--text-primary)]">${escapeHtml(series.titleBn)}</span>` : ''}
      </nav>

      ${series ? `
        <header class="grid grid-cols-1 md:grid-cols-[164px_minmax(0,1fr)] gap-6 md:gap-8 items-center mb-9 pb-8 border-b border-[var(--border-hairline)]">
          <div class="aspect-square rounded-2xl overflow-hidden bg-[var(--accent-soft)] border border-[var(--border-hairline)] flex items-center justify-center">
            ${queue[0]?.coverImageUrl
              ? `<img src="${escapeHtml(queue[0].coverImageUrl)}" alt="${escapeHtml(series.titleBn)}" class="w-full h-full object-cover" loading="eager">`
              : `<span class="font-editorial text-2xl font-bold text-[var(--accent-text)] text-center p-5">${escapeHtml(series.titleBn)}</span>`}
          </div>
          <div>
            <p class="text-xs font-semibold text-[var(--accent-text)] mb-2">AUDIO SERIES · ${escapeHtml(series.kickerBn)}</p>
            <h1 class="font-editorial text-3xl sm:text-4xl font-bold leading-tight">${escapeHtml(series.titleBn)}</h1>
            <p class="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mt-3 max-w-3xl">${escapeHtml(series.descriptionBn)}</p>
            <p class="text-xs text-[var(--text-muted)] mt-3">${toBnDigits(queue.length)}টি পর্ব · সর্বমোট প্রায় ${toBnDigits(totalMinutes)} মিনিট</p>
            <div class="flex flex-wrap gap-2 mt-5">
              <button id="listen-play-all" type="button" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold hover:opacity-90">▶ সব পর্ব চালান</button>
              <button id="listen-share-series" type="button" class="px-4 py-2.5 rounded-full border border-[var(--border-strong)] text-sm">শেয়ার</button>
              <a href="/listen" data-link class="px-4 py-2.5 rounded-full border border-[var(--border-strong)] text-sm">সব অডিও সিরিজ</a>
            </div>
          </div>
        </header>
      ` : `
        <header class="max-w-3xl mb-8">
          <p class="text-xs font-semibold text-[var(--accent-text)] mb-2">শুনুন · LISTEN & LEARN</p>
          <h1 class="font-editorial text-3xl sm:text-4xl font-bold">অডিও পাঠাগার</h1>
          <p class="mt-3 text-base text-[var(--text-secondary)]">প্রকাশিত অডিও শুনুন, অথবা ডিভাইসের বাংলা ভয়েসে প্রবন্ধ শুনুন। সিরিজ বেছে নিন কিংবা সব প্রকাশিত লেখা ধারাবাহিকভাবে চালান।</p>
          <div class="flex flex-wrap items-center gap-3 mt-5">
            <button id="listen-play-all" type="button" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-sm font-semibold hover:opacity-90">▶ সব অডিও চালান</button>
            <a href="/rss.xml" download="porishor-rss.xml" type="application/rss+xml" class="inline-flex px-4 py-2.5 rounded-full border border-[var(--border-strong)] text-sm">RSS ফিড</a>
            <a href="/audio-rss.xml" download="porishor-audio-rss.xml" type="application/rss+xml" class="inline-flex px-4 py-2.5 rounded-full border border-[var(--border-strong)] text-sm">Audio RSS</a>
          </div>
        </header>
        ${READING_LISTS.length ? `
          <section class="mb-10">
            <div class="flex items-end justify-between gap-3 mb-4">
              <div><h2 class="font-editorial text-xl sm:text-2xl font-semibold">অডিও সিরিজ ও সাজানো পাঠ</h2><p class="text-xs text-[var(--text-muted)] mt-1">একটি সিরিজ বেছে নিয়ে পর্ব ধরে শুনুন।</p></div>
              <span class="text-xs text-[var(--text-muted)]">${toBnDigits(READING_LISTS.length)}টি সিরিজ</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">${renderSeriesCards()}</div>
          </section>
        ` : ''}
      `}

      <section class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-6 lg:gap-8 items-start">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div><h2 class="font-editorial text-xl font-semibold">${series ? 'পর্বসমূহ' : 'সর্বশেষ অডিও ও প্রবন্ধ'}</h2><p class="text-xs text-[var(--text-muted)] mt-1">${toBnDigits(queue.length)}টি পর্ব · প্রায় ${toBnDigits(totalMinutes)} মিনিট</p></div>
            ${series ? '' : '<span class="text-xs text-[var(--text-muted)]">পুরোনো থেকে নতুন ক্রমে প্লে হবে</span>'}
          </div>
          <div class="space-y-2.5" id="listen-episode-list">
            ${episodeCards || '<div class="rounded-xl border border-[var(--border-hairline)] p-8 text-center text-sm text-[var(--text-muted)]">এখনো কোনো প্রকাশিত প্রবন্ধ নেই।</div>'}
          </div>
          <p class="text-[11px] text-[var(--text-muted)] mt-5">যে প্রবন্ধে অডিও ফাইল যুক্ত আছে সেটি সরাসরি বাজবে। অন্য প্রবন্ধ ডিভাইসের Text-to-Speech দিয়ে শোনা যাবে।</p>
        </div>

        <aside class="lg:sticky lg:top-24 min-w-0">
          <section id="listen-player-panel" class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-4 sm:p-5 shadow-[var(--shadow-soft)]" aria-label="অডিও প্লেয়ার">
            <div class="flex items-center gap-3 mb-4">
              <div class="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[var(--accent-soft)] flex items-center justify-center">
                <img id="listen-cover" class="hidden w-full h-full object-cover" alt="">
                <span id="listen-cover-fallback" class="font-editorial text-xl font-bold text-[var(--accent-text)]">প</span>
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-[10px] font-semibold tracking-wide text-[var(--status-success)]">● READY TO PLAY</p>
                <h2 id="listen-now-title" class="font-editorial font-semibold text-sm leading-snug mt-1">এখন কিছু চলছে না</h2>
                <p id="listen-now-episode" class="text-[11px] text-[var(--text-muted)] mt-1">তালিকা থেকে একটি পর্ব বেছে নিন</p>
              </div>
            </div>
            <p id="listen-now-status" class="text-[11px] text-[var(--text-muted)] mb-3" aria-live="polite">প্লে করার জন্য প্রস্তুত।</p>
            <audio id="listen-audio" preload="metadata" class="hidden"></audio>
            <div class="space-y-1.5 mb-4">
              <input id="listen-progress" type="range" min="0" max="100" step="0.1" value="0" aria-label="অডিওর অবস্থান" class="w-full accent-[var(--accent)] disabled:opacity-40" disabled>
              <div class="flex items-center justify-between text-[10px] text-[var(--text-muted)] tabular-nums"><span id="listen-current-time">০:০০</span><span id="listen-total-time">০:০০</span></div>
            </div>
            <div class="flex items-center justify-center gap-4 sm:gap-5 mb-5">
              <button id="listen-previous" type="button" aria-label="আগের পর্ব" title="আগের পর্ব" class="w-10 h-10 rounded-full border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--accent-text)] disabled:opacity-35" disabled>⏮</button>
              <button id="listen-back-15" type="button" aria-label="১৫ সেকেন্ড পিছিয়ে যান" title="১৫ সেকেন্ড পিছিয়ে যান" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)]">−১৫</button>
              <button id="listen-play-toggle" type="button" aria-label="প্লে" class="w-14 h-14 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xl shadow-md hover:scale-[1.03] transition-transform disabled:opacity-40" disabled>▶</button>
              <button id="listen-forward-15" type="button" aria-label="১৫ সেকেন্ড এগিয়ে যান" title="১৫ সেকেন্ড এগিয়ে যান" class="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)]">+১৫</button>
              <button id="listen-next" type="button" aria-label="পরের পর্ব" title="পরের পর্ব" class="w-10 h-10 rounded-full border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--accent-text)] disabled:opacity-35" disabled>⏭</button>
            </div>

            <div class="mb-4">
              <div class="flex items-center justify-between text-[11px] text-[var(--text-secondary)] mb-2"><span>গতি</span><span>Playback speed</span></div>
              <div class="grid grid-cols-4 rounded-xl bg-[var(--bg-surface)] p-1 gap-1">
                <button type="button" data-audio-rate="1" class="rounded-lg py-2 text-xs font-medium bg-[var(--bg-reading)] shadow-sm">1×</button>
                <button type="button" data-audio-rate="1.25" class="rounded-lg py-2 text-xs font-medium">1.25×</button>
                <button type="button" data-audio-rate="1.5" class="rounded-lg py-2 text-xs font-medium">1.5×</button>
                <button type="button" data-audio-rate="2" class="rounded-lg py-2 text-xs font-medium">2×</button>
              </div>
            </div>

            <div class="mb-4">
              <div class="text-[11px] text-[var(--text-secondary)] mb-2">◷ স্লিপ টাইমার</div>
              <div class="grid grid-cols-3 rounded-xl bg-[var(--bg-surface)] p-1 gap-1">
                <button type="button" data-sleep-minutes="15" class="rounded-lg py-2 text-[11px]">১৫ মিনিট</button>
                <button type="button" data-sleep-minutes="30" class="rounded-lg py-2 text-[11px]">৩০ মিনিট</button>
                <button type="button" data-sleep-end="true" class="rounded-lg py-2 text-[11px]">পর্ব শেষে</button>
              </div>
              <p id="listen-sleep-status" class="text-[10px] text-[var(--text-muted)] mt-2" aria-live="polite">টাইমার বন্ধ</p>
            </div>

            <div class="pt-3 border-t border-[var(--border-hairline)]">
              <div class="flex items-center justify-between gap-2 mb-2"><h3 class="text-xs font-semibold">এরপর শুনুন · Up next</h3><span id="listen-queue-count" class="text-[10px] text-[var(--text-muted)]"></span></div>
              <ol id="listen-up-next" class="divide-y divide-[var(--border-hairline)] max-h-52 overflow-y-auto subtle-scroll">
                <li class="py-3 text-xs text-[var(--text-muted)]">পরবর্তী পর্ব এখানে দেখা যাবে।</li>
              </ol>
            </div>
            <div class="mt-4 flex justify-between gap-2">
              <label class="text-[11px] text-[var(--text-muted)]">বাংলা ভয়েস
                <select id="listen-voice" class="block mt-1 max-w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs"><option value="">স্বয়ংক্রিয়</option></select>
              </label>
              <button id="listen-stop" type="button" class="self-end px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs">বন্ধ করুন</button>
            </div>
          </section>
        </aside>
      </section>
    </div>
  `;
}

export function bindListenPageEvents(params = new URLSearchParams()): void {
  const { queue } = getAudioQueue(params);
  const audio = document.getElementById('listen-audio') as HTMLAudioElement | null;
  const title = document.getElementById('listen-now-title');
  const episodeLabel = document.getElementById('listen-now-episode');
  const status = document.getElementById('listen-now-status');
  const cover = document.getElementById('listen-cover') as HTMLImageElement | null;
  const coverFallback = document.getElementById('listen-cover-fallback');
  const playButton = document.getElementById('listen-play-toggle') as HTMLButtonElement | null;
  const previousButton = document.getElementById('listen-previous') as HTMLButtonElement | null;
  const nextButton = document.getElementById('listen-next') as HTMLButtonElement | null;
  const progress = document.getElementById('listen-progress') as HTMLInputElement | null;
  const currentTimeLabel = document.getElementById('listen-current-time');
  const totalTimeLabel = document.getElementById('listen-total-time');
  const upNext = document.getElementById('listen-up-next');
  const queueCount = document.getElementById('listen-queue-count');
  const sleepStatus = document.getElementById('listen-sleep-status');
  const voiceSelect = document.getElementById('listen-voice') as HTMLSelectElement | null;

  if (!audio || !playButton || !queue.length) return;

  let currentIndex = -1;
  let mode: 'file' | 'tts' | null = null;
  let isPlaying = false;
  let playbackRate = 1;
  let sleepAfterCurrent = false;
  let sleepTimer: number | undefined;
  let savedProgress = readAudioProgress();

  try {
    const storedRate = Number(localStorage.getItem(AUDIO_RATE_KEY));
    if (storedRate >= 1 && storedRate <= 2) playbackRate = storedRate;
  } catch {}

  const setStatus = (message: string) => { if (status) status.textContent = message; };
  const updateTime = () => {
    if (mode !== 'file' || !Number.isFinite(audio.duration)) return;
    if (currentTimeLabel) currentTimeLabel.textContent = formatAudioTime(audio.currentTime);
    if (totalTimeLabel) totalTimeLabel.textContent = formatAudioTime(audio.duration);
    if (progress) {
      progress.disabled = false;
      progress.value = String(audio.duration > 0 ? (audio.currentTime / audio.duration) * 100 : 0);
    }
  };
  const renderQueue = () => {
    const nextItems = queue.slice(Math.max(0, currentIndex + 1));
    if (queueCount) queueCount.textContent = `${toBnDigits(nextItems.length)} পর্ব বাকি`;
    if (upNext) {
      upNext.innerHTML = nextItems.length
        ? nextItems.slice(0, 8).map((post, offset) => `
            <li>
              <button type="button" data-queue-index="${currentIndex + 1 + offset}" class="w-full py-2.5 flex items-center gap-3 text-left hover:text-[var(--accent-text)]">
                <span class="font-mono text-[10px] text-[var(--text-muted)]">${toBnDigits(String(currentIndex + 2 + offset).padStart(2, '0'))}</span>
                <span class="min-w-0 flex-1 text-xs font-medium truncate">${escapeHtml(post.title)}</span>
                <span class="text-[10px] text-[var(--text-muted)]">${post.audioUrl ? 'MP3' : 'TTS'}</span>
              </button>
            </li>
          `).join('')
        : '<li class="py-3 text-xs text-[var(--text-muted)]">এটাই শেষ পর্ব।</li>';
    }
  };
  const renderCurrent = () => {
    const post = queue[currentIndex];
    if (!post) return;
    if (title) title.textContent = post.title;
    if (episodeLabel) episodeLabel.textContent = `Episode ${toBnDigits(currentIndex + 1)} of ${toBnDigits(queue.length)} · ${post.authorName}`;
    if (cover && post.coverImageUrl) {
      cover.src = post.coverImageUrl;
      cover.alt = post.title;
      cover.classList.remove('hidden');
      coverFallback?.classList.add('hidden');
    } else {
      cover?.removeAttribute('src');
      cover?.classList.add('hidden');
      if (coverFallback) {
        coverFallback.textContent = post.title.trim().slice(0, 1) || 'প';
        coverFallback.classList.remove('hidden');
      }
    }
    if (playButton) {
      playButton.textContent = isPlaying ? 'Ⅱ' : '▶';
      playButton.setAttribute('aria-label', isPlaying ? 'বিরতি' : 'প্লে');
    }
    if (previousButton) previousButton.disabled = currentIndex <= 0;
    if (nextButton) nextButton.disabled = currentIndex >= queue.length - 1;
    document.querySelectorAll<HTMLElement>('[data-episode-card]').forEach((card) => {
      const active = Number(card.dataset.episodeCard) === currentIndex;
      card.classList.toggle('border-[var(--accent)]', active);
      card.classList.toggle('bg-[var(--accent-soft)]', active);
    });
    renderQueue();
  };
  const clearSleepTimer = () => {
    if (sleepTimer !== undefined) window.clearTimeout(sleepTimer);
    sleepTimer = undefined;
    sleepAfterCurrent = false;
  };
  const stopPlayback = (message = 'প্লেব্যাক বন্ধ করা হয়েছে।') => {
    audio.pause();
    stopAudioReading();
    mode = null;
    isPlaying = false;
    clearSleepTimer();
    setStatus(message);
    renderCurrent();
  };

  const playTrack = (index: number) => {
    if (index < 0 || index >= queue.length) return;
    currentIndex = index;
    const post = queue[index];
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    stopAudioReading();
    mode = post.audioUrl ? 'file' : 'tts';
    isPlaying = true;
    savedProgress = readAudioProgress();
    if (progress) {
      progress.value = '0';
      progress.disabled = !post.audioUrl;
    }
    if (currentTimeLabel) currentTimeLabel.textContent = '০:০০';
    if (totalTimeLabel) totalTimeLabel.textContent = post.audioUrl ? 'লোড হচ্ছে…' : `প্রায় ${toBnDigits(post.readingMinutes)} মিনিট`;
    renderCurrent();
    setStatus(post.audioUrl ? 'অডিও ফাইল লোড হচ্ছে…' : 'ডিভাইসের বাংলা ভয়েসে প্রবন্ধটি পড়া হচ্ছে…');

    if (post.audioUrl) {
      audio.src = post.audioUrl;
      audio.playbackRate = playbackRate;
      const restorePosition = () => {
        const position = Number(savedProgress[post.id] || 0);
        if (position > 0 && Number.isFinite(audio.duration) && position < audio.duration - 3) {
          try { audio.currentTime = position; } catch {}
        }
      };
      audio.addEventListener('loadedmetadata', restorePosition, { once: true });
      void audio.play().then(() => {
        setStatus('অডিও চলছে।');
        updateTime();
      }).catch(() => {
        isPlaying = false;
        setStatus('অডিও চালু হয়নি। আবার Play চাপুন অথবা অ্যাডমিনে ফাইলের লিংক পরীক্ষা করুন।');
        renderCurrent();
      });
    } else {
      const textContent = post.bodyHtml.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      try {
        startAudioReading(textContent, () => {
          isPlaying = false;
          mode = null;
          if (sleepAfterCurrent) {
            stopPlayback('স্লিপ টাইমার অনুযায়ী পর্ব শেষে প্লেব্যাক বন্ধ হয়েছে।');
          } else if (currentIndex < queue.length - 1) {
            playTrack(currentIndex + 1);
          } else {
            setStatus('সব পর্ব শোনা শেষ হয়েছে।');
            renderCurrent();
          }
        });
      } catch (error) {
        isPlaying = false;
        mode = null;
        setStatus(error instanceof Error ? error.message : 'অডিও চালু করা যায়নি।');
      }
      renderCurrent();
    }
  };

  const populateVoices = () => {
    if (!voiceSelect) return;
    const selected = voiceSelect.value;
    const voices = getAudioReadingVoices();
    voiceSelect.innerHTML = '<option value="">স্বয়ংক্রিয় বাংলা ভয়েস</option>' + voices.map((voice) =>
      '<option value="' + escapeHtml(voice.voiceURI) + '">' + escapeHtml(voice.name + ' (' + voice.lang + ')') + '</option>'
    ).join('');
    if (selected && voices.some((voice) => voice.voiceURI === selected)) voiceSelect.value = selected;
  };
  populateVoices();
  if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = populateVoices;
  voiceSelect?.addEventListener('change', () => {
    setAudioReadingVoice(voiceSelect.value);
    setStatus('ভয়েস পছন্দ সংরক্ষণ হয়েছে।');
  });

  document.getElementById('listen-play-all')?.addEventListener('click', () => playTrack(0));
  document.querySelectorAll<HTMLButtonElement>('[data-play-index]').forEach((button) => {
    button.addEventListener('click', () => playTrack(Number(button.dataset.playIndex)));
  });
  upNext?.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-queue-index]');
    if (button) playTrack(Number(button.dataset.queueIndex));
  });

  playButton.addEventListener('click', () => {
    if (isPlaying) {
      if (mode === 'file') audio.pause();
      else pauseAudioReading();
      isPlaying = false;
      setStatus('অডিও বিরতিতে আছে।');
      renderCurrent();
      return;
    }
    if (currentIndex < 0 || mode === null) {
      playTrack(currentIndex < 0 ? 0 : currentIndex);
      return;
    }
    if (mode === 'file') {
      void audio.play().then(() => {
        isPlaying = true;
        setStatus('অডিও চলছে।');
        renderCurrent();
      }).catch(() => setStatus('অডিও চালু করা যায়নি।'));
    } else {
      resumeAudioReading();
      isPlaying = true;
      setStatus('অডিও চলছে।');
      renderCurrent();
    }
  });

  previousButton?.addEventListener('click', () => playTrack(currentIndex - 1));
  nextButton?.addEventListener('click', () => playTrack(currentIndex + 1));
  document.getElementById('listen-stop')?.addEventListener('click', () => stopPlayback());

  document.getElementById('listen-back-15')?.addEventListener('click', () => {
    if (mode === 'file') audio.currentTime = Math.max(0, audio.currentTime - 15);
  });
  document.getElementById('listen-forward-15')?.addEventListener('click', () => {
    if (mode === 'file' && Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, audio.currentTime + 15);
  });
  progress?.addEventListener('input', () => {
    if (mode === 'file' && Number.isFinite(audio.duration)) {
      audio.currentTime = (Number(progress.value) / 100) * audio.duration;
      updateTime();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-audio-rate]').forEach((button) => {
    button.addEventListener('click', () => {
      playbackRate = Number(button.dataset.audioRate) || 1;
      setAudioReadingRate(playbackRate);
      audio.playbackRate = playbackRate;
      try { localStorage.setItem(AUDIO_RATE_KEY, String(playbackRate)); } catch {}
      document.querySelectorAll<HTMLButtonElement>('[data-audio-rate]').forEach((item) => {
        const active = Number(item.dataset.audioRate) === playbackRate;
        item.classList.toggle('bg-[var(--bg-reading)]', active);
        item.classList.toggle('shadow-sm', active);
      });
    });
  });
  document.querySelector<HTMLButtonElement>(`[data-audio-rate="${playbackRate}"]`)?.click();

  document.querySelectorAll<HTMLButtonElement>('[data-sleep-minutes]').forEach((button) => {
    button.addEventListener('click', () => {
      clearSleepTimer();
      const minutes = Number(button.dataset.sleepMinutes);
      sleepTimer = window.setTimeout(() => stopPlayback('স্লিপ টাইমার শেষ হয়েছে।'), minutes * 60_000);
      if (sleepStatus) sleepStatus.textContent = `${toBnDigits(minutes)} মিনিট পর প্লেব্যাক বন্ধ হবে।`;
    });
  });
  document.querySelector<HTMLButtonElement>('[data-sleep-end]')?.addEventListener('click', () => {
    clearSleepTimer();
    sleepAfterCurrent = true;
    if (sleepStatus) sleepStatus.textContent = 'বর্তমান পর্ব শেষে প্লেব্যাক বন্ধ হবে।';
  });

  audio.addEventListener('timeupdate', () => {
    updateTime();
    if (mode === 'file' && currentIndex >= 0) {
      const post = queue[currentIndex];
      savedProgress[post.id] = Math.floor(audio.currentTime);
      try { localStorage.setItem(AUDIO_PROGRESS_KEY, JSON.stringify(savedProgress)); } catch {}
    }
  });
  audio.addEventListener('loadedmetadata', updateTime);
  audio.addEventListener('ended', () => {
    if (currentIndex >= 0) {
      delete savedProgress[queue[currentIndex].id];
      try { localStorage.setItem(AUDIO_PROGRESS_KEY, JSON.stringify(savedProgress)); } catch {}
    }
    if (sleepAfterCurrent) stopPlayback('স্লিপ টাইমার অনুযায়ী পর্ব শেষে প্লেব্যাক বন্ধ হয়েছে।');
    else if (currentIndex < queue.length - 1) playTrack(currentIndex + 1);
    else {
      isPlaying = false;
      mode = null;
      setStatus('সব পর্ব শোনা শেষ হয়েছে।');
      renderCurrent();
    }
  });
  audio.addEventListener('error', () => {
    if (mode === 'file') {
      isPlaying = false;
      setStatus('অডিও ফাইল লোড করা যায়নি। ফাইলের লিংক বা Storage permission পরীক্ষা করুন।');
      renderCurrent();
    }
  });

  document.getElementById('listen-share-series')?.addEventListener('click', async () => {
    const shareData = { title: document.title, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(window.location.href);
        setStatus('সিরিজের লিংক কপি হয়েছে।');
      }
    } catch {}
  });

  playButton.disabled = false;
  updateTime();
}
