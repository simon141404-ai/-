type AudioVoice = SpeechSynthesisVoice;

type Chunk = { text: string; start: number; length: number };

/** Bengali TTS reads roughly 13 characters a second at 1x, used for time labels. */
export const AUDIO_CHARS_PER_SECOND = 13;
const CHARS_PER_SECOND = AUDIO_CHARS_PER_SECOND;
const TICK_MS = 250;
const KEEPALIVE_MS = 9000;
const VOICE_WAIT_MS = 2500;

let chunks: Chunk[] = [];
let chunkIndex = 0;
let chunkOffset = 0;
let spokenChars = 0;
let totalChars = 0;
let rate = 1;
let selectedVoiceURI = '';
let onComplete: (() => void) | undefined;
let runId = 0;
let cachedVoices: AudioVoice[] = [];
let progressListener: ((state: AudioReadingProgress) => void) | undefined;
let playingState = false;
let pausedState = false;
let notice = '';
let ticker: number | undefined;
let keepAlive: number | undefined;
let chunkStartedAt = 0;
let lastBoundaryAt = 0;
let voicesPromise: Promise<AudioVoice[]> | null = null;

export type AudioReadingProgress = {
  ratio: number;
  elapsedSec: number;
  durationSec: number;
  playing: boolean;
  paused: boolean;
  finished: boolean;
  /** Set when the device lacks a Bangla voice or speech could not start. */
  notice?: string;
};

/**
 * Chrome fills getVoices() asynchronously, so a call at page load returns an
 * empty list. This resolves once voices exist, or gives up after a short wait.
 */
export function ensureAudioVoices(): Promise<AudioVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length) {
    cachedVoices = immediate;
    return Promise.resolve(immediate);
  }
  if (voicesPromise) return voicesPromise;

  voicesPromise = new Promise<AudioVoice[]>((resolve) => {
    let settled = false;
    const finish = (voices: AudioVoice[]) => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', onChange);
      window.clearInterval(poll);
      if (voices.length) cachedVoices = voices;
      resolve(voices);
    };
    const read = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length) finish(voices);
      return voices;
    };
    const onChange = () => {
      read();
    };
    window.speechSynthesis.addEventListener('voiceschanged', onChange);
    read();
    let waited = 0;
    const poll = window.setInterval(() => {
      waited += 120;
      if (read().length || waited >= VOICE_WAIT_MS) {
        finish(window.speechSynthesis.getVoices());
      }
    }, 120);
  });
  return voicesPromise;
}

function loadVoices(): AudioVoice[] {
  if (!('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length) cachedVoices = voices;
  return cachedVoices;
}

/** Prefers a Bangla voice, then the saved choice, then any voice the device offers. */
function resolveVoice(): { voice?: AudioVoice; missingBangla: boolean } {
  const voices = loadVoices();
  const isBangla = (voice: AudioVoice) => /^bn([-_]|$)/i.test(voice.lang || '');
  if (selectedVoiceURI) {
    const chosen = voices.find((voice) => voice.voiceURI === selectedVoiceURI);
    if (chosen) return { voice: chosen, missingBangla: !isBangla(chosen) };
  }
  const bangla =
    voices.find((voice) => /^bn[-_]bd/i.test(voice.lang || '')) ||
    voices.find((voice) => /^bn[-_]in/i.test(voice.lang || '')) ||
    voices.find(isBangla);
  if (bangla) return { voice: bangla, missingBangla: false };
  return { voice: voices[0], missingBangla: voices.length > 0 };
}

function durationSeconds(): number {
  return totalChars > 0 ? Math.round(totalChars / (CHARS_PER_SECOND * rate)) : 0;
}

function emitProgress(finished = false): void {
  if (!progressListener) return;
  const ratio = totalChars > 0 ? Math.min(1, Math.max(0, spokenChars / totalChars)) : 0;
  const durationSec = durationSeconds();
  progressListener({
    ratio,
    elapsedSec: Math.round(ratio * durationSec),
    durationSec,
    playing: playingState,
    paused: pausedState,
    finished,
    notice: notice || undefined,
  });
}

function stopTicker(): void {
  if (ticker) window.clearInterval(ticker);
  if (keepAlive) window.clearInterval(keepAlive);
  ticker = undefined;
  keepAlive = undefined;
}

/**
 * Chrome drops events on long utterances and can hang the queue, so the
 * position is also advanced from a timer and the engine is nudged periodically.
 */
function startTicker(expectedRun: number): void {
  stopTicker();
  ticker = window.setInterval(() => {
    if (expectedRun !== runId || !playingState || pausedState) return;
    const chunk = chunks[chunkIndex];
    if (!chunk) return;
    const chunkEnd = chunk.start + chunk.length;
    if (Date.now() - lastBoundaryAt > 400) {
      const estimated = chunk.start + chunkOffset + ((Date.now() - chunkStartedAt) / 1000) * CHARS_PER_SECOND * rate;
      const next = Math.min(chunkEnd, Math.max(spokenChars, estimated));
      if (next > spokenChars) spokenChars = next;
    }
    emitProgress();
  }, TICK_MS);
  keepAlive = window.setInterval(() => {
    if (expectedRun !== runId || !playingState || pausedState) return;
    if (!window.speechSynthesis.speaking) return;
    // Documented Chrome workaround: pause/resume keeps long reads alive.
    window.speechSynthesis.pause();
    window.speechSynthesis.resume();
  }, KEEPALIVE_MS);
}

function chunksOf(source: string): Chunk[] {
  const text = source.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const sentences = text.match(/[^।.!?]+[।.!?]?/g) || [text];
  const pieces: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    const part = sentence.trim();
    if (!part) continue;
    if (current && current.length + part.length + 1 > 180) {
      pieces.push(current);
      current = '';
    }
    if (part.length > 180) {
      for (const word of part.split(' ')) {
        if (current && current.length + word.length + 1 > 180) {
          pieces.push(current);
          current = '';
        }
        current += (current ? ' ' : '') + word;
      }
    } else {
      current += (current ? ' ' : '') + part;
    }
  }
  if (current) pieces.push(current);

  const result: Chunk[] = [];
  let cursor = 0;
  for (const piece of pieces) {
    result.push({ text: piece, start: cursor, length: piece.length });
    cursor += piece.length + 1;
  }
  return result;
}

function finishRun(): void {
  const done = onComplete;
  onComplete = undefined;
  chunks = [];
  chunkIndex = 0;
  chunkOffset = 0;
  playingState = false;
  pausedState = false;
  stopTicker();
  emitProgress(true);
  done?.();
}

function advanceChunk(expectedRun: number, spoken: boolean): void {
  const chunk = chunks[chunkIndex];
  if (spoken && chunk) spokenChars = Math.max(spokenChars, chunk.start + chunk.length);
  chunkIndex += 1;
  chunkOffset = 0;
  if (chunkIndex >= chunks.length) {
    finishRun();
    return;
  }
  emitProgress();
  // A short gap avoids dropped chunks in some Android/Chromium speech engines.
  window.setTimeout(() => speakCurrent(expectedRun), 70);
}

function speakCurrent(expectedRun: number): void {
  if (expectedRun !== runId) return;
  const chunk = chunks[chunkIndex];
  if (!chunk) {
    finishRun();
    return;
  }
  const remainingText = chunk.text.slice(chunkOffset);
  if (!remainingText.trim()) {
    advanceChunk(expectedRun, true);
    return;
  }

  const utterance = new SpeechSynthesisUtterance(remainingText);
  utterance.rate = rate;
  const { voice, missingBangla } = resolveVoice();
  if (!voice) {
    notice = 'ব্রাউজারে কোনো ভয়েস পাওয়া যায়নি। সেটিংস থেকে ভয়েস চালু করে আবার চেষ্টা করুন।';
    playingState = false;
    pausedState = false;
    stopTicker();
    emitProgress();
    return;
  }
  utterance.voice = voice;
  utterance.lang = voice.lang || 'bn-BD';
  if (missingBangla) {
    notice = 'এই ডিভাইসে বাংলা ভয়েস নেই — ডিফল্ট ভয়েসে পড়া হচ্ছে। বাংলা ভয়েস ইনস্টল করলে উচ্চারণ আরও ভালো হবে।';
  } else if (notice.startsWith('এই ডিভাইসে বাংলা ভয়েস নেই')) {
    notice = '';
  }

  playingState = true;
  pausedState = false;
  chunkStartedAt = Date.now();
  lastBoundaryAt = 0;

  utterance.onstart = () => {
    if (expectedRun !== runId) return;
    chunkStartedAt = Date.now();
    lastBoundaryAt = Date.now();
    emitProgress();
  };
  utterance.onboundary = (event) => {
    if (expectedRun !== runId) return;
    lastBoundaryAt = Date.now();
    const charIndex = typeof event.charIndex === 'number' ? event.charIndex : 0;
    const position = chunk.start + chunkOffset + charIndex;
    if (position > spokenChars) {
      spokenChars = position;
      emitProgress();
    }
  };
  utterance.onend = () => {
    if (expectedRun !== runId) return;
    advanceChunk(expectedRun, true);
  };
  utterance.onerror = (event) => {
    if (expectedRun !== runId) return;
    const error = (event as SpeechSynthesisErrorEvent).error;
    if (error === 'canceled' || error === 'interrupted') return;
    if (error === 'not-allowed') {
      notice = 'ব্রাউজার অডিও বাজানোর অনুমতি দেয়নি। পেজে একবার ক্লিক করে আবার Play চাপুন।';
      playingState = false;
      pausedState = false;
      stopTicker();
      emitProgress();
      return;
    }
    if (
      error === 'synthesis-failed' ||
      error === 'audio-busy' ||
      error === 'language-unavailable' ||
      error === 'voice-unavailable'
    ) {
      notice = 'এই ভয়েসে পড়া যাচ্ছে না — অন্য একটি ভয়েস বেছে নিন।';
    }
    advanceChunk(expectedRun, false);
  };

  emitProgress();
  window.speechSynthesis.speak(utterance);
}

export function getAudioReadingVoices(): AudioVoice[] {
  return loadVoices()
    .slice()
    .sort((a, b) => {
      const aBn = a.lang.toLowerCase().startsWith('bn') ? 0 : 1;
      const bBn = b.lang.toLowerCase().startsWith('bn') ? 0 : 1;
      return aBn - bBn || a.name.localeCompare(b.name);
    });
}

export function hasBanglaVoice(): boolean {
  return loadVoices().some((voice) => /^bn([-_]|$)/i.test(voice.lang || ''));
}

export function setAudioReadingVoice(voiceURI: string): void {
  selectedVoiceURI = voiceURI;
  try {
    if (voiceURI) window.localStorage.setItem('porishor_audio_voice_v1', voiceURI);
    else window.localStorage.removeItem('porishor_audio_voice_v1');
  } catch {
    // Voice selection still works for the current page if storage is unavailable.
  }
}

export function startAudioReading(source: string, done?: () => void): void {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    throw new Error('এই ব্রাউজারে অডিও রিডার সমর্থিত নয়।');
  }

  stopAudioReading();
  try {
    selectedVoiceURI = selectedVoiceURI || window.localStorage.getItem('porishor_audio_voice_v1') || '';
  } catch {
    // Continue with the browser's default voice.
  }
  chunks = chunksOf(source);
  if (!chunks.length) throw new Error('শোনানোর মতো কোনো লেখা পাওয়া যায়নি।');

  const last = chunks[chunks.length - 1];
  totalChars = last.start + last.length;
  chunkIndex = 0;
  chunkOffset = 0;
  spokenChars = 0;
  notice = '';
  playingState = true;
  pausedState = false;
  onComplete = done;
  const currentRun = runId;
  emitProgress();
  startTicker(currentRun);

  // Cancel first so a stale queue cannot swallow the new utterance, then wait
  // for the voice list before speaking.
  window.speechSynthesis.cancel();
  void ensureAudioVoices().then((voices) => {
    if (currentRun !== runId) return;
    if (!voices.length) {
      notice = 'ব্রাউজারে কোনো ভয়েস পাওয়া যায়নি। সেটিংস থেকে ভয়েস চালু করে আবার চেষ্টা করুন।';
      playingState = false;
      stopTicker();
      emitProgress();
      return;
    }
    window.setTimeout(() => speakCurrent(currentRun), 90);
  });
}

export function pauseAudioReading(): void {
  pausedState = true;
  if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
    window.speechSynthesis.pause();
  }
  emitProgress();
}

export function resumeAudioReading(): void {
  pausedState = false;
  chunkStartedAt = Date.now();
  if ('speechSynthesis' in window && window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  emitProgress();
}

export function stopAudioReading(): void {
  runId += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  stopTicker();
  chunks = [];
  chunkIndex = 0;
  chunkOffset = 0;
  totalChars = 0;
  spokenChars = 0;
  playingState = false;
  pausedState = false;
  notice = '';
  onComplete = undefined;
  // A reset, not a completion: listeners must not announce "finished" here.
  emitProgress();
}

export function onAudioReadingProgress(listener: (state: AudioReadingProgress) => void): () => void {
  progressListener = listener;
  emitProgress();
  return () => {
    if (progressListener === listener) progressListener = undefined;
  };
}

export function isAudioReadingPaused(): boolean {
  return playingState && pausedState;
}

export function isAudioReadingPlaying(): boolean {
  return playingState;
}

/** Restarts narration at a fraction of the piece, so the slider and skip buttons can jump. */
export function seekAudioReading(ratio: number): void {
  if (!chunks.length) return;
  const targetChar = Math.min(totalChars, Math.max(0, ratio * totalChars));
  const foundIndex = chunks.findIndex((chunk) => targetChar < chunk.start + chunk.length);
  const nextIndex = foundIndex === -1 ? chunks.length - 1 : foundIndex;
  const chunk = chunks[nextIndex];
  runId += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  chunkIndex = nextIndex;
  chunkOffset = Math.max(0, Math.min(chunk.length, Math.round(targetChar - chunk.start)));
  spokenChars = chunk.start + chunkOffset;
  playingState = true;
  pausedState = false;
  const currentRun = runId;
  startTicker(currentRun);
  emitProgress();
  window.setTimeout(() => speakCurrent(currentRun), 80);
}

export function skipAudioReading(seconds: number): void {
  if (!chunks.length) return;
  const durationSec = totalChars / (CHARS_PER_SECOND * rate);
  if (durationSec <= 0) return;
  seekAudioReading(spokenChars / totalChars + seconds / durationSec);
}

export function setAudioReadingRate(value: number): void {
  const next = Math.min(2, Math.max(0.65, Number.isFinite(value) ? value : 1));
  if (next === rate) return;
  const wasPlaying = playingState;
  const ratio = totalChars > 0 ? spokenChars / totalChars : 0;
  rate = next;
  if (wasPlaying && chunks.length) {
    // Re-speak the current position so the new rate applies immediately.
    seekAudioReading(ratio);
  } else {
    emitProgress();
  }
}
