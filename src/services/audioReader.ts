let utterances: SpeechSynthesisUtterance[] = [];
let index = 0;
let rate = 1;
let onComplete: (() => void) | undefined;
function chunksOf(text: string): string[] {
  const sentences = text.replace(/\\s+/g, ' ').trim().match(/[^।.!?]+[।.!?]?/g) || [];
  const chunks: string[] = []; let current = '';
  for (const sentence of sentences) { if ((current + ' ' + sentence).length > 220 && current) { chunks.push(current.trim()); current = sentence; } else current += ' ' + sentence; }
  if (current.trim()) chunks.push(current.trim()); return chunks;
}
function speakNext(): void {
  if (index >= utterances.length) { const done = onComplete; onComplete = undefined; utterances = []; done?.(); return; }
  const item = utterances[index]; item.rate = rate; item.onend = () => { index++; speakNext(); }; item.onerror = () => { index++; speakNext(); }; window.speechSynthesis.speak(item);
}
export function startAudioReading(text: string, done?: () => void): void {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) throw new Error('এই ব্রাউজারে বাংলা অডিও রিডার সমর্থিত নয়।');
  stopAudioReading(); const parts = chunksOf(text); if (!parts.length) return;
  utterances = parts.map((part) => { const item = new SpeechSynthesisUtterance(part); item.lang = 'bn-BD'; const voices = speechSynthesis.getVoices(); const voice = voices.find((v) => v.lang.toLowerCase() === 'bn-bd') || voices.find((v) => v.lang.toLowerCase().startsWith('bn')); if (voice) item.voice = voice; return item; });
  index = 0; onComplete = done; speakNext();
}
export function pauseAudioReading(): void { window.speechSynthesis?.pause(); }
export function resumeAudioReading(): void { window.speechSynthesis?.resume(); }
export function stopAudioReading(): void { window.speechSynthesis?.cancel(); utterances = []; index = 0; onComplete = undefined; }
export function setAudioReadingRate(value: number): void { rate = Math.min(1.6, Math.max(0.7, value || 1)); }