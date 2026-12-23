type AudioVoice = SpeechSynthesisVoice;

let utterances: SpeechSynthesisUtterance[] = [];
let index = 0;
let rate = 1;
let selectedVoiceURI = '';
let onComplete: (() => void) | undefined;
let runId = 0;
let cachedVoices: AudioVoice[] = [];
/** Bengali TTS reads roughly 13 characters a second at 1x, used for time labels. */
export const AUDIO_CHARS_PER_SECOND = 13;
const CHARS_PER_SECOND = AUDIO_CHARS_PER_SECOND;
let chunkChars: number[] = [];
let spokenChars = 0;
let totalChars = 0;
let progressListener: ((state: AudioReadingProgress) => void) | undefined;
let playingState = false;
let pausedState = false;

export type AudioReadingProgress = {
  ratio: number;
  elapsedSec: number;
  durationSec: number;
  playing: boolean;
  paused: boolean;
  finished: boolean;
};

function loadVoices(): AudioVoice[] {
  if (!('speechSynthesis' in window)) return [];
  cachedVoices = window.speechSynthesis.getVoices();
  return cachedVoices;
}

function preferredVoice(): AudioVoice | undefined {
  const voices = cachedVoices.length ? cachedVoices : loadVoices();
  if (selectedVoiceURI) {
    const selected = voices.find((voice) => voice.voiceURI === selectedVoiceURI);
    if (selected) return selected;
  }
  return voices.find((voice) => voice.lang.toLowerCase() === 'bn-bd')
    || voices.find((voice) => voice.lang.toLowerCase().startsWith('bn-'))
    || voices.find((voice) => voice.lang.toLowerCase() === 'bn')
    || undefined;
}

function emitProgress(finished = false): void {
  if (!progressListener) return;
  const ratio = totalChars > 0 ? Math.min(1, spokenChars / totalChars) : 0;
  const durationSec = Math.round(totalChars / CHARS_PER_SECOND);
  progressListener({
    ratio,
    elapsedSec: Math.round(ratio * durationSec),
    durationSec,
    playing: playingState,
    paused: pausedState,
    finished,
  });
}

function chunksOf(source: string): string[] {
  const text = source.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const sentences = text.match(/[^।.!?]+[।.!?]?/g) || [text];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    const part = sentence.trim();
    if (!part) continue;
    if (current && (current.length + part.length + 1 > 180)) {
      chunks.push(current);
      current = '';
    }
    if (part.length > 180) {
      const words = part.split(' ');
      for (const word of words) {
        if (current && current.length + word.length + 1 > 180) {
          chunks.push(current);
          current = '';
        }
        current += (current ? ' ' : '') + word;
      }
    } else {
      current += (current ? ' ' : '') + part;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function speakNext(expectedRun: number): void {
  if (expectedRun !== runId) return;
  if (index >= utterances.length) {
    const done = onComplete;
    onComplete = undefined;
    utterances = [];
    index = 0;
    playingState = false;
    pausedState = false;
    emitProgress(true);
    done?.();
    return;
  }

  const item = utterances[index];
  item.rate = rate;
  playingState = true;
  pausedState = false;
  const voice = preferredVoice();
  if (voice) {
    item.voice = voice;
    item.lang = voice.lang || 'bn-BD';
  } else {
    item.lang = 'bn-BD';
  }
  item.onend = () => {
    if (expectedRun !== runId) return;
    spokenChars += chunkChars[index] || 0;
    index += 1;
    emitProgress(index >= utterances.length);
    // A short gap avoids dropped chunks in some Android/Chromium speech engines.
    window.setTimeout(() => speakNext(expectedRun), 80);
  };
  item.onerror = (event) => {
    if (expectedRun !== runId || event.error === 'canceled' || event.error === 'interrupted') return;
    index += 1;
    window.setTimeout(() => speakNext(expectedRun), 80);
  };
  window.speechSynthesis.speak(item);
}

export function getAudioReadingVoices(): AudioVoice[] {
  return loadVoices().slice().sort((a, b) => {
    const aBn = a.lang.toLowerCase().startsWith('bn') ? 0 : 1;
    const bBn = b.lang.toLowerCase().startsWith('bn') ? 0 : 1;
    return aBn - bBn || a.name.localeCompare(b.name);
  });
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
    throw new Error('এই ব্রাউজারে অডিও রিডার সমর্থিত নয়।');
  }

  stopAudioReading();
  try {
    selectedVoiceURI = selectedVoiceURI || window.localStorage.getItem('porishor_audio_voice_v1') || '';
  } catch {
    // Continue with the browser's default Bengali voice.
  }
  const parts = chunksOf(source);
  if (!parts.length) throw new Error('শোনানোর মতো কোনো লেখা পাওয়া যায়নি।');

  utterances = parts.map((part) => new SpeechSynthesisUtterance(part));
  chunkChars = parts.map((part) => part.length);
  totalChars = chunkChars.reduce((sum, n) => sum + n, 0);
  spokenChars = 0;
  index = 0;
  emitProgress();
  onComplete = done;
  const currentRun = runId;
  loadVoices();
  speakNext(currentRun);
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
  if ('speechSynthesis' in window && window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  emitProgress();
}

export function stopAudioReading(): void {
  runId += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  utterances = [];
  chunkChars = [];
  totalChars = 0;
  spokenChars = 0;
  index = 0;
  playingState = false;
  pausedState = false;
  onComplete = undefined;
  emitProgress(true);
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
  if (!utterances.length) return;
  const targetChar = Math.min(totalChars, Math.max(0, ratio * totalChars));
  let acc = 0;
  let nextIndex = 0;
  for (let i = 0; i < chunkChars.length; i += 1) {
    if (acc + chunkChars[i] > targetChar) break;
    acc += chunkChars[i];
    nextIndex = i + 1;
  }
  runId += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  index = Math.min(nextIndex, utterances.length - 1);
  spokenChars = chunkChars.slice(0, index).reduce((sum, n) => sum + n, 0);
  emitProgress();
  window.setTimeout(() => speakNext(runId), 60);
}

export function skipAudioReading(seconds: number): void {
  if (!utterances.length) return;
  const durationSec = totalChars / CHARS_PER_SECOND;
  if (durationSec <= 0) return;
  seekAudioReading(spokenChars / totalChars + seconds / durationSec);
}

export function setAudioReadingRate(value: number): void {
  rate = Math.min(2, Math.max(0.65, Number.isFinite(value) ? value : 1));
}
