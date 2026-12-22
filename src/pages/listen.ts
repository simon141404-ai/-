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
import { escapeHtml, formatDhakaDate, toBnDigits, updateDocumentMeta } from '../utils/format';

let activePostId: string | null = null;

export function renderListenPage(): string {
  const posts = getDb().posts
    .filter((post) => post.status === 'published')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  updateDocumentMeta({
    title: 'অডিও পাঠাগার — পরিসর',
    description: 'পরিসরের বাংলা প্রবন্ধ শুনুন।',
  });

  const cards = posts.map((post, index) => `
    <article data-listen-card data-audio-kind="${post.audioUrl ? 'file' : 'tts'}" data-search="${escapeHtml((post.title + ' ' + post.authorName + ' ' + post.summary).toLocaleLowerCase())}" class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] p-5">
      <div class="text-[11px] text-[var(--text-muted)] mb-2">পর্ব ${toBnDigits(index + 1)} · ${escapeHtml(formatDhakaDate(post.publishedAt))}</div>
      <h2 class="font-editorial text-xl font-semibold text-[var(--text-primary)]">${escapeHtml(post.title)}</h2>
      <p class="text-sm text-[var(--text-secondary)] mt-2">${escapeHtml(post.summary)}</p>
      ${post.audioUrl ? `<audio data-audio-post="${escapeHtml(post.id)}" class="w-full mt-4" controls preload="none" src="${escapeHtml(post.audioUrl)}"></audio>` : `<div class="flex justify-between items-center mt-4"><span class="text-xs text-[var(--text-muted)]">${toBnDigits(post.readingMinutes)} মিনিটের পাঠ</span><button type="button" data-listen-post="${escapeHtml(post.id)}" class="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs font-semibold">▶ শুনুন</button></div>`}
      <a href="/post/${encodeURIComponent(post.slug)}" data-link class="inline-block mt-3 text-xs text-[var(--accent-text)]">প্রবন্ধ পড়ুন →</a>
    </article>
  `).join('');

  return `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <header class="max-w-3xl mb-9">
        <p class="text-xs font-semibold text-[var(--accent-text)] mb-2">শুনুন · AUDIO LIBRARY</p>
        <h1 class="font-editorial text-3xl sm:text-4xl font-bold">অডিও পাঠাগার</h1>
        <p class="mt-3 text-base text-[var(--text-secondary)]">প্রকাশিত অডিও শুনুন, অথবা ডিভাইসের বাংলা ভয়েসে প্রবন্ধ শুনুন। অডিও ফাইল ও Text-to-Speech লেখা আলাদা করে খুঁজে নিতে পারবেন।</p>
        <div class="mt-5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_190px] gap-3">
          <label class="block"><span class="sr-only">অডিও লাইব্রেরি খুঁজুন</span><input id="listen-search" type="search" placeholder="শিরোনাম, লেখক বা বিষয় খুঁজুন…" class="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-4 py-3 text-sm text-[var(--text-primary)]" autocomplete="off"></label>
          <label class="block"><span class="sr-only">অডিওর ধরন বাছাই করুন</span><select id="listen-filter" class="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-reading)] px-3 py-3 text-sm text-[var(--text-primary)]"><option value="all">সব ধরনের অডিও</option><option value="file">আপলোড করা অডিও</option><option value="tts">ডিভাইসের ভয়েস</option></select></label>
        </div>
        <p id="listen-results-count" class="text-xs text-[var(--text-muted)] mt-3" aria-live="polite"></p>
        <a href="/audio-rss.xml" target="_blank" rel="noopener" class="inline-flex mt-4 px-4 py-2 rounded-full border text-sm">RSS পডকাস্ট ফিড</a>
      </header>

      <section class="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 mb-8" aria-label="অডিও প্লেয়ার">
        <div id="listen-now-title" class="font-semibold">এখন কিছু চলছে না</div>
        <p id="listen-now-status" class="text-xs text-[var(--text-muted)] mt-1" aria-live="polite">তালিকা থেকে প্রবন্ধ বেছে নিন।</p>
        <div class="flex flex-wrap items-center gap-2 mt-4">
          <button id="listen-resume" type="button" class="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--bg-canvas)] text-xs">▶ চালান</button>
          <button id="listen-pause" type="button" class="px-3 py-2 rounded-full border text-xs">বিরতি</button>
          <button id="listen-stop" type="button" class="px-3 py-2 rounded-full border text-xs">বন্ধ</button>
          <label class="text-xs text-[var(--text-muted)]">ভয়েস
            <select id="listen-voice" class="ml-1 max-w-[220px] rounded-lg border bg-[var(--bg-canvas)] px-2 py-1.5">
              <option value="">স্বয়ংক্রিয় বাংলা ভয়েস</option>
            </select>
          </label>
          <label class="text-xs text-[var(--text-muted)] ml-auto">গতি
            <select id="listen-rate" class="ml-1 rounded-lg border bg-[var(--bg-canvas)] px-2 py-1.5">
              <option value="0.7">০.৭×</option>
              <option value="0.85">০.৮৫×</option>
              <option value="1" selected>১×</option>
              <option value="1.15">১.১৫×</option>
              <option value="1.3">১.৩×</option>
              <option value="1.5">১.৫×</option>
              <option value="1.75">১.৭৫×</option>
            </select>
          </label>
        </div>
      </section>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${cards || '<p class="text-sm text-[var(--text-muted)]">এখনো কোনো প্রকাশিত প্রবন্ধ নেই।</p>'}
      </div>
      <p class="text-[11px] text-[var(--text-muted)] mt-8">যেসব প্রবন্ধে অডিও ফাইল যুক্ত আছে সেগুলো সরাসরি প্লে হবে। অন্য প্রবন্ধে ডিভাইসের Text-to-Speech ব্যবহার হবে।</p>
    </div>
  `;
}

export function bindListenPageEvents(): void {
  const posts = getDb().posts.filter((post) => post.status === 'published');
  const title = document.getElementById('listen-now-title');
  const status = document.getElementById('listen-now-status');
  const rate = document.getElementById('listen-rate') as HTMLSelectElement | null;
  const voiceSelect = document.getElementById('listen-voice') as HTMLSelectElement | null;
  const searchInput = document.getElementById('listen-search') as HTMLInputElement | null;
  const filterSelect = document.getElementById('listen-filter') as HTMLSelectElement | null;
  const resultCount = document.getElementById('listen-results-count');
  const listenCards = Array.from(document.querySelectorAll<HTMLElement>('[data-listen-card]'));
  const filterListenCards = () => {
    const query = (searchInput?.value || '').trim().toLocaleLowerCase();
    const kind = filterSelect?.value || 'all';
    let visible = 0;
    listenCards.forEach((card) => {
      const matchesKind = kind === 'all' || card.dataset.audioKind === kind;
      const matchesQuery = !query || (card.dataset.search || '').includes(query);
      const show = matchesKind && matchesQuery;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (resultCount) resultCount.textContent = `${toBnDigits(visible)}টি প্রবন্ধ পাওয়া গেছে`;
  };
  searchInput?.addEventListener('input', filterListenCards);
  filterSelect?.addEventListener('change', filterListenCards);
  filterListenCards();
  const audioProgressKey = 'porishor_audio_progress_v1';
  const readAudioProgress = (): Record<string, number> => {
    try { return JSON.parse(localStorage.getItem(audioProgressKey) || '{}') as Record<string, number>; } catch { return {}; }
  };
  document.querySelectorAll<HTMLAudioElement>('audio[data-audio-post]').forEach((player) => {
    const postId = player.dataset.audioPost;
    if (!postId) return;
    const savedSeconds = readAudioProgress()[postId] || 0;
    player.addEventListener('loadedmetadata', () => {
      if (savedSeconds > 0 && savedSeconds < player.duration - 3) player.currentTime = savedSeconds;
    }, { once: true });
    player.addEventListener('timeupdate', () => {
      const progress = readAudioProgress();
      progress[postId] = Math.floor(player.currentTime);
      try { localStorage.setItem(audioProgressKey, JSON.stringify(progress)); } catch {}
    });
    player.addEventListener('ended', () => {
      const progress = readAudioProgress();
      delete progress[postId];
      try { localStorage.setItem(audioProgressKey, JSON.stringify(progress)); } catch {}
    });
    if (rate) player.playbackRate = Number(rate.value);
  });

  const populateVoices = () => {
    if (!voiceSelect) return;
    const selected = voiceSelect.value;
    const voices = getAudioReadingVoices();
    voiceSelect.innerHTML = '<option value="">স্বয়ংক্রিয় বাংলা ভয়েস</option>' + voices.map((voice) =>
      '<option value="' + escapeHtml(voice.voiceURI) + '">' +
      escapeHtml(voice.name + ' (' + voice.lang + ')') + '</option>'
    ).join('');
    if (selected && voices.some((voice) => voice.voiceURI === selected)) voiceSelect.value = selected;
  };

  populateVoices();
  if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = populateVoices;

  document.querySelectorAll<HTMLButtonElement>('[data-listen-post]').forEach((button) => {
    button.addEventListener('click', () => {
      const post = posts.find((item) => item.id === button.dataset.listenPost);
      if (!post) return;
      activePostId = post.id;
      if (title) title.textContent = post.title;
      if (status) status.textContent = 'প্রবন্ধটি পড়ে শোনানো হচ্ছে…';
      try {
        startAudioReading(post.bodyHtml.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' '), () => {
          if (status) status.textContent = 'শোনা সম্পন্ন হয়েছে।';
        });
      } catch (error) {
        if (status) status.textContent = error instanceof Error ? error.message : 'অডিও চালু করা যায়নি।';
      }
    });
  });

  document.getElementById('listen-resume')?.addEventListener('click', () => {
    if (activePostId) resumeAudioReading();
    else document.querySelector<HTMLButtonElement>('[data-listen-post]')?.click();
  });
  document.getElementById('listen-pause')?.addEventListener('click', () => {
    pauseAudioReading();
    if (status) status.textContent = 'অডিও বিরতিতে আছে।';
  });
  document.getElementById('listen-stop')?.addEventListener('click', () => {
    stopAudioReading();
    activePostId = null;
    if (title) title.textContent = 'এখন কিছু চলছে না';
    if (status) status.textContent = 'অডিও বন্ধ করা হয়েছে।';
  });
  rate?.addEventListener('change', () => {
    setAudioReadingRate(Number(rate.value));
    document.querySelectorAll<HTMLAudioElement>('audio[data-audio-post]').forEach((player) => { player.playbackRate = Number(rate.value); });
  });
  voiceSelect?.addEventListener('change', () => {
    setAudioReadingVoice(voiceSelect.value);
    if (status) status.textContent = 'ভয়েস পছন্দ সংরক্ষণ হয়েছে। নতুন করে চালালে প্রয়োগ হবে।';
  });
}
