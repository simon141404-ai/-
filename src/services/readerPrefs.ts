export type ResolvedReaderTheme =
  | 'paper'
  | 'sepia'
  | 'mint'
  | 'sky'
  | 'clay'
  | 'bright'
  | 'dark-blue'
  | 'ink'
  | 'charcoal'
  | 'forest'
  | 'jamun'
  | 'river'
  | 'black';

export type ReaderTheme = ResolvedReaderTheme | 'auto';

export type ReaderFont =
  | 'Hind Siliguri'
  | 'Noto Sans Bengali'
  | 'Noto Serif Bengali'
  | 'Tiro Bangla';

export type ReaderLineHeight = '1.45' | '1.75' | '2.1';

export interface ReaderPrefs {
  theme: ReaderTheme;
  font: ReaderFont;
  sizePct: number;
  lineHeight: ReaderLineHeight;
}

export interface SignedInReader {
  email: string;
  name: string;
  signedInAt: string;
}

interface PendingOtp {
  email: string;
  code: string;
  expiresAt: number;
}

export interface ReaderThemeOption {
  id: ResolvedReaderTheme;
  label: string;
  swatchBg: string;
  swatchBorder: string;
  swatchText: string;
  isDark: boolean;
}

const READER_PREFS_KEY = 'porishor_reader_prefs_v1';
const LEGACY_THEME_KEY = 'porishor_theme_v1';
const LEGACY_FONT_SIZE_KEY = 'porishor_font_size_v1';
const READER_AUTH_KEY = 'porishor_reader_auth_v1';
const PENDING_OTP_KEY = 'porishor_reader_otp_v1';

const BASE_FONT_PX = 17;

export const LIGHT_THEME_OPTIONS: ReaderThemeOption[] = [
  { id: 'paper', label: 'পেপার', swatchBg: '#F8F7F4', swatchBorder: 'rgba(28,28,30,0.16)', swatchText: '#1C1C1E', isDark: false },
  { id: 'sepia', label: 'সেপিয়া', swatchBg: '#F4ECD8', swatchBorder: 'rgba(59,47,32,0.2)', swatchText: '#3B2F20', isDark: false },
  { id: 'mint', label: 'মিন্ট', swatchBg: '#EDF5F0', swatchBorder: 'rgba(22,43,33,0.18)', swatchText: '#162B21', isDark: false },
  { id: 'sky', label: 'স্কাই', swatchBg: '#EEF4FA', swatchBorder: 'rgba(21,37,54,0.18)', swatchText: '#152536', isDark: false },
  { id: 'clay', label: 'ক্লে', swatchBg: '#F5EFEA', swatchBorder: 'rgba(46,35,29,0.18)', swatchText: '#2E231D', isDark: false },
  { id: 'bright', label: 'ব্রাইট', swatchBg: '#FFFFFF', swatchBorder: 'rgba(0,0,0,0.18)', swatchText: '#111111', isDark: false },
];

export const DARK_THEME_OPTIONS: ReaderThemeOption[] = [
  { id: 'dark-blue', label: 'ডার্ক ব্লু', swatchBg: '#0F172A', swatchBorder: 'rgba(148,163,184,0.34)', swatchText: '#E2E8F0', isDark: true },
  { id: 'ink', label: 'ইঙ্ক', swatchBg: '#12151C', swatchBorder: 'rgba(136,146,164,0.32)', swatchText: '#DCE1EB', isDark: true },
  { id: 'charcoal', label: 'চারকোল', swatchBg: '#1C1C1E', swatchBorder: 'rgba(142,142,147,0.34)', swatchText: '#E5E5EA', isDark: true },
  { id: 'forest', label: 'ফরেস্ট', swatchBg: '#111D18', swatchBorder: 'rgba(131,161,146,0.32)', swatchText: '#DCEAE3', isDark: true },
  { id: 'jamun', label: 'জামুন', swatchBg: '#1A1221', swatchBorder: 'rgba(156,137,173,0.34)', swatchText: '#EAE0F2', isDark: true },
  { id: 'river', label: 'রিভার', swatchBg: '#101D24', swatchBorder: 'rgba(130,159,173,0.34)', swatchText: '#DCEBF2', isDark: true },
  { id: 'black', label: 'ব্ল্যাক', swatchBg: '#000000', swatchBorder: 'rgba(228,228,231,0.3)', swatchText: '#E4E4E7', isDark: true },
];

export const ALL_THEME_OPTIONS: ReaderThemeOption[] = [
  ...LIGHT_THEME_OPTIONS,
  ...DARK_THEME_OPTIONS,
];

export const READER_THEME_OPTIONS = ALL_THEME_OPTIONS;

const DARK_THEME_IDS = new Set<string>(DARK_THEME_OPTIONS.map((t) => t.id));
const ALL_THEME_IDS = new Set<string>(ALL_THEME_OPTIONS.map((t) => t.id));

export const READER_FONT_OPTIONS: Array<{
  id: ReaderFont;
  label: string;
  preview: string;
  stack: string;
}> = [
  {
    id: 'Hind Siliguri',
    label: 'Hind Siliguri',
    preview: 'পড়তে আরাম লাগুক',
    stack: "'Hind Siliguri', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'Noto Sans Bengali',
    label: 'Noto Sans',
    preview: 'পড়তে আরাম লাগুক',
    stack: "'Noto Sans Bengali', 'Hind Siliguri', sans-serif",
  },
  {
    id: 'Noto Serif Bengali',
    label: 'Noto Serif',
    preview: 'পড়তে আরাম লাগুক',
    stack: "'Noto Serif Bengali', 'Hind Siliguri', Georgia, serif",
  },
  {
    id: 'Tiro Bangla',
    label: 'Tiro Bangla',
    preview: 'পড়তে আরাম লাগুক',
    stack: "'Tiro Bangla', 'Noto Serif Bengali', Georgia, serif",
  },
];

export const READER_LINE_HEIGHT_OPTIONS: Array<{ id: ReaderLineHeight; label: string }> = [
  { id: '1.45', label: 'ঘন' },
  { id: '1.75', label: 'স্বাভাবিক' },
  { id: '2.1', label: 'প্রশস্ত' },
];

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  theme: 'paper',
  font: 'Hind Siliguri',
  sizePct: 100,
  lineHeight: '1.75',
};

function migrateLegacyTheme(val: unknown): ReaderTheme {
  if (val === 'auto') return 'auto';
  if (val === 'dark') return 'charcoal';
  if (val === 'light') return 'paper';
  if (typeof val === 'string' && ALL_THEME_IDS.has(val)) return val as ResolvedReaderTheme;
  return DEFAULT_READER_PREFS.theme;
}

function migrateLegacyLineHeight(val: unknown): ReaderLineHeight {
  if (val === '1.45' || val === '1.75' || val === '2.1') return val;
  if (val === '1.6') return '1.45';
  if (val === '1.8') return '1.75';
  if (val === '2.0') return '2.1';
  return DEFAULT_READER_PREFS.lineHeight;
}

export function resolveTheme(theme: ReaderTheme): ResolvedReaderTheme {
  if (theme === 'auto') {
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark-blue' : 'paper';
  }
  return theme;
}

function isDarkTheme(theme: ReaderTheme): boolean {
  return DARK_THEME_IDS.has(resolveTheme(theme));
}

function getFontStack(font: ReaderFont): string {
  return (
    READER_FONT_OPTIONS.find((f) => f.id === font)?.stack ||
    "'Hind Siliguri', -apple-system, BlinkMacSystemFont, sans-serif"
  );
}

export function clampSizePct(pct: number): number {
  return Math.max(80, Math.min(150, Math.round(pct / 5) * 5));
}

export function getReaderPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(READER_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReaderPrefs>;
      const validTheme = migrateLegacyTheme(parsed.theme);
      const validFont = READER_FONT_OPTIONS.some((f) => f.id === parsed.font)
        ? (parsed.font as ReaderFont)
        : DEFAULT_READER_PREFS.font;
      const validLh = migrateLegacyLineHeight(parsed.lineHeight);
      const validSize =
        typeof parsed.sizePct === 'number' && !Number.isNaN(parsed.sizePct)
          ? clampSizePct(parsed.sizePct)
          : DEFAULT_READER_PREFS.sizePct;
      return { theme: validTheme, font: validFont, sizePct: validSize, lineHeight: validLh };
    }
  } catch {}

  try {
    const legacyTheme = localStorage.getItem(LEGACY_THEME_KEY);
    if (legacyTheme === 'dark') {
      return { ...DEFAULT_READER_PREFS, theme: 'charcoal' };
    }
  } catch {}

  return { ...DEFAULT_READER_PREFS };
}

let mediaWatcherBound = false;
function ensureSystemThemeWatcher(): void {
  if (mediaWatcherBound || typeof window === 'undefined' || !window.matchMedia) return;
  mediaWatcherBound = true;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    const prefs = getReaderPrefs();
    if (prefs.theme === 'auto') applyReaderPrefs(prefs);
  };
  if (mq.addEventListener) mq.addEventListener('change', onChange);
}

export function applyReaderPrefs(input?: ReaderPrefs): ReaderPrefs {
  const prefs = input || getReaderPrefs();
  const root = document.documentElement;
  const resolved = resolveTheme(prefs.theme);

  root.dataset.theme = resolved;
  root.classList.toggle('dark', DARK_THEME_IDS.has(resolved));

  const px = Number(((BASE_FONT_PX * prefs.sizePct) / 100).toFixed(1));
  root.style.setProperty('--reader-font', getFontStack(prefs.font));
  root.style.setProperty('--reader-size', `${px}px`);
  root.style.setProperty('--article-font-size', `${px}px`);
  root.style.setProperty('--reader-line-height', prefs.lineHeight);

  ensureSystemThemeWatcher();
  return prefs;
}

export function saveReaderPrefs(patch: Partial<ReaderPrefs>): ReaderPrefs {
  const current = getReaderPrefs();
  const next: ReaderPrefs = {
    theme: patch.theme ?? current.theme,
    font: patch.font ?? current.font,
    sizePct: patch.sizePct !== undefined ? clampSizePct(patch.sizePct) : current.sizePct,
    lineHeight: patch.lineHeight ?? current.lineHeight,
  };
  try {
    localStorage.setItem(READER_PREFS_KEY, JSON.stringify(next));
    localStorage.setItem(LEGACY_THEME_KEY, isDarkTheme(next.theme) ? 'dark' : 'light');
    localStorage.setItem(LEGACY_FONT_SIZE_KEY, String(Math.round((BASE_FONT_PX * next.sizePct) / 100)));
  } catch {}
  return applyReaderPrefs(next);
}

export function resetReaderPrefs(): ReaderPrefs {
  return saveReaderPrefs({ ...DEFAULT_READER_PREFS });
}

export function syncThemeToggleToReaderPrefs(): 'dark' | 'light' {
  const current = getReaderPrefs();
  const currentlyDark = isDarkTheme(current.theme);
  const nextTheme: ReaderTheme = currentlyDark ? 'paper' : 'dark-blue';
  saveReaderPrefs({ theme: nextTheme });
  return currentlyDark ? 'light' : 'dark';
}

// -----------------------------------------------------------------------------
// Passwordless 6-Digit OTP Reader Sign-in (Local Preview Mode — no SMTP server)
// -----------------------------------------------------------------------------
export function getSignedInReader(): SignedInReader | null {
  try {
    const raw = localStorage.getItem(READER_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SignedInReader;
    if (parsed && typeof parsed.email === 'string' && parsed.email.includes('@')) {
      return parsed;
    }
  } catch {}
  return null;
}

export function getReaderInitial(reader: SignedInReader): string {
  const src = (reader.name || reader.email || 'প').trim();
  const chars = Array.from(src);
  return (chars[0] || 'প').toUpperCase();
}

export function createPendingOtp(emailInput: string): PendingOtp {
  const email = emailInput.trim().toLowerCase();
  let code = '';
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    code = String(100000 + (arr[0] % 900000));
  } else {
    code = String(Math.floor(100000 + Math.random() * 900000));
  }
  const otp: PendingOtp = {
    email,
    code,
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  try {
    sessionStorage.setItem(PENDING_OTP_KEY, JSON.stringify(otp));
  } catch {}
  return otp;
}

export function getPendingOtp(): PendingOtp | null {
  try {
    const raw = sessionStorage.getItem(PENDING_OTP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingOtp;
    if (!parsed || typeof parsed.email !== 'string' || typeof parsed.code !== 'string') return null;
    if (Date.now() > parsed.expiresAt) {
      sessionStorage.removeItem(PENDING_OTP_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingOtp(): void {
  try {
    sessionStorage.removeItem(PENDING_OTP_KEY);
  } catch {}
}

export function verifyPendingOtp(
  emailInput: string,
  codeInput: string,
): { ok: true; reader: SignedInReader } | { ok: false; error: string } {
  const pending = getPendingOtp();
  const email = emailInput.trim().toLowerCase();
  const normalizedCode = codeInput.replace(/\D/g, '');
  if (!pending || pending.email !== email) {
    return { ok: false, error: 'প্রথমে ইমেইল দিয়ে একটি যাচাইকরণ কোড তৈরি করুন।' };
  }
  if (Date.now() > pending.expiresAt) {
    clearPendingOtp();
    return { ok: false, error: 'কোডের মেয়াদ শেষ হয়ে গেছে। নতুন কোড তৈরি করুন।' };
  }
  if (normalizedCode !== pending.code) {
    return { ok: false, error: 'কোডটি মেলেনি। ৬ সংখ্যার সঠিক কোডটি লিখুন।' };
  }

  const localPart = email.split('@')[0] || 'পাঠক';
  const reader: SignedInReader = {
    email,
    name: localPart,
    signedInAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(READER_AUTH_KEY, JSON.stringify(reader));
  } catch {}
  clearPendingOtp();
  return { ok: true, reader };
}

export function signOutReader(): void {
  try {
    localStorage.removeItem(READER_AUTH_KEY);
  } catch {}
  clearPendingOtp();
}
