type AudioVoice = SpeechSynthesisVoice;

let utterances: SpeechSynthesisUtterance[] = [];
let index = 0;
let rate = 1;
let selectedVoiceURI = '';
let onComplete: (() => void) | undefined;
let runId = 0;
let cachedVoices: AudioVoice[] = [];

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
    done?.();
    return;
  }

  const item = utterances[index];
  item.rate = rate;
  const voice = preferredVoice();
  if (voice) {
    item.voice = voice;
    item.lang = voice.lang || 'bn-BD';
  } else {
    item.lang = 'bn-BD';
  }
  item.onend = () => {
    if (expectedRun !== runId) return;
    index += 1;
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
  index = 0;
  onComplete = done;
  const currentRun = runId;
  loadVoices();
  speakNext(currentRun);
}

export function pauseAudioReading(): void {
  if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
    window.speechSynthesis.pause();
  }
}

export function resumeAudioReading(): void {
  if ('speechSynthesis' in window && window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
}

export function stopAudioReading(): void {
  runId += 1;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  utterances = [];
  index = 0;
  onComplete = undefined;
}

export function setAudioReadingRate(value: number): void {
  rate = Math.min(1.8, Math.max(0.65, Number.isFinite(value) ? value : 1));
}
