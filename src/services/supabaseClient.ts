export type AdminProfile = {
  user_id: string;
  email: string;
  display_name: string;
  role: 'owner' | 'editor';
  is_active: boolean;
};

export type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number; // milliseconds since epoch
  expires_in?: number;
  token_type?: string;
  user: { id: string; email?: string };
  admin_profile?: Pick<AdminProfile, 'email' | 'display_name' | 'role'>;
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
const SESSION_KEY = 'porishor_supabase_session_v1';

let refreshPromise: Promise<SupabaseSession> | null = null;

export const isSupabaseConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_KEY);

export function getSupabaseConfig(): { url: string; key: string } {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Supabase environment variables are not configured.');
  }
  return { url: SUPABASE_URL, key: SUPABASE_KEY };
}

function normalizeExpiresAt(value?: number, expiresIn?: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1_000_000_000_000 ? value * 1000 : value;
  }
  return Date.now() + Math.max(60, expiresIn || 3600) * 1000;
}

function normalizeSession(session: SupabaseSession): SupabaseSession {
  return {
    ...session,
    expires_at: normalizeExpiresAt(session.expires_at, session.expires_in),
  };
}

export function readSupabaseSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseSession;
    if (!parsed?.access_token || !parsed?.refresh_token || !parsed?.user?.id) return null;
    const normalized = normalizeSession(parsed);
    if (normalized.expires_at !== parsed.expires_at) saveSupabaseSession(normalized);
    return normalized;
  } catch {
    return null;
  }
}

export function saveSupabaseSession(session: SupabaseSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(normalizeSession(session)));
  } catch {
    throw new Error('এই ব্রাউজারে নিরাপদ সেশন সংরক্ষণ করা যাচ্ছে না।');
  }
}

function getErrorMessage(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data && typeof data === 'object') {
    const value = data as Record<string, unknown>;
    for (const key of ['msg', 'message', 'error_description', 'error', 'hint', 'details']) {
      if (typeof value[key] === 'string' && value[key]) return value[key] as string;
    }
  }
  return 'Supabase request failed.';
}

export async function supabaseRequest<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  const { url, key } = getSupabaseConfig();
  const headers = new Headers(options.headers);
  headers.set('apikey', key);
  if (!headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken || key}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${url}${path}`, { ...options, headers });
  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }
  if (!response.ok) {
    throw new Error(getErrorMessage(data) || `Supabase request failed (${response.status}).`);
  }
  return data as T;
}

/** Send a real Supabase email OTP for a reader account. */
const OTP_ERROR_HINTS: Array<[RegExp, string]> = [
  [/email_address_not_authorized|email address not authorized/i, 'এই ঠিকানায় এখনো মেইল পাঠানোর অনুমতি নেই। সাইটের অ্যাডমিনকে SMTP সেটআপ করতে বলুন।'],
  [/over_email_send_rate_limit|rate limit|too many/i, 'একটু আগেই কোড পাঠানো হয়েছে। ৬০ সেকেন্ড অপেক্ষা করে আবার চেষ্টা করুন।'],
  [/signups? not allowed|signup is disabled/i, 'নতুন অ্যাকাউন্ট তৈরি এখন বন্ধ আছে। পরে আবার চেষ্টা করুন।'],
  [/invalid.*email|email.*invalid/i, 'ইমেইল ঠিকানাটি সঠিক নয়।'],
  [/failed to fetch|network/i, 'নেটওয়ার্ক সমস্যা — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।'],
];

export async function sendReaderEmailOtp(email: string): Promise<void> {
  const redirectTo = encodeURIComponent(`${window.location.origin}/`);
  try {
    await supabaseRequest(`/auth/v1/otp?redirect_to=${redirectTo}`, {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), create_user: true }),
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const hint = OTP_ERROR_HINTS.find(([pattern]) => pattern.test(raw));
    throw new Error(hint ? hint[1] : `কোড পাঠানো যায়নি: ${raw}`);
  }
}

/** Verify a Supabase email OTP and persist the authenticated reader session. */
export async function verifyReaderEmailOtp(email: string, token: string): Promise<SupabaseSession> {
  const response = await supabaseRequest<SupabaseSession>('/auth/v1/verify', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), token: token.replace(/\D/g, ''), type: 'email' }),
  });
  const session = normalizeSession(response);
  saveSupabaseSession(session);
  return session;
}

export async function signInWithPassword(email: string, password: string): Promise<SupabaseSession> {
  const response = await supabaseRequest<SupabaseSession>(
    '/auth/v1/token?grant_type=password',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );
  const session = normalizeSession(response);
  saveSupabaseSession(session);
  return session;
}

async function readerPasswordRequest(
  action: 'signin' | 'signup',
  email: string,
  password: string,
  displayName?: string,
): Promise<SupabaseSession> {
  const response = await fetch('/api/reader-auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, email: email.trim().toLowerCase(), password, displayName }),
  });
  const data = (await response.json().catch(() => null)) as
    | { ok?: boolean; message?: string; session?: SupabaseSession }
    | null;
  if (!response.ok || !data?.ok || !data.session) {
    throw new Error(
      data?.message || 'প্রবেশ করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
    );
  }
  const session = normalizeSession(data.session);
  saveSupabaseSession(session);
  return session;
}

/** Password sign-in for reader accounts (works without any mail provider). */
export function signInReaderWithPassword(email: string, password: string): Promise<SupabaseSession> {
  return readerPasswordRequest('signin', email, password);
}

/** Creates a reader account with a password; the address is confirmed server-side. */
export function signUpReaderWithPassword(
  email: string,
  password: string,
  displayName?: string,
): Promise<SupabaseSession> {
  return readerPasswordRequest('signup', email, password, displayName);
}

export async function refreshSupabaseSession(
  refreshToken?: string,
  previousProfile?: SupabaseSession['admin_profile'],
): Promise<SupabaseSession> {
  const current = readSupabaseSession();
  const token = refreshToken || current?.refresh_token;
  if (!token) throw new Error('সেশন রিফ্রেশ টোকেন পাওয়া যায়নি।');

  const response = await supabaseRequest<SupabaseSession>(
    '/auth/v1/token?grant_type=refresh_token',
    { method: 'POST', body: JSON.stringify({ refresh_token: token }) },
  );
  const session = normalizeSession({
    ...response,
    admin_profile: previousProfile || current?.admin_profile,
  });
  saveSupabaseSession(session);
  return session;
}

/** Refresh is single-flight because Supabase rotates refresh tokens on use. */
export async function getValidSupabaseSession(forceRefresh = false): Promise<SupabaseSession | null> {
  const session = readSupabaseSession();
  if (!session) return null;
  if (!forceRefresh && session.expires_at > Date.now() + 60_000) return session;
  if (refreshPromise) return refreshPromise;

  refreshPromise = refreshSupabaseSession(session.refresh_token, session.admin_profile)
    .catch((error) => {
      localStorage.removeItem(SESSION_KEY);
      throw error;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

export async function signOutSupabase(): Promise<void> {
  const session = readSupabaseSession();
  // Clear local authorization synchronously before navigating away from protected routes.
  localStorage.removeItem(SESSION_KEY);
  if (session) {
    await supabaseRequest('/auth/v1/logout', { method: 'POST' }, session.access_token).catch(() => undefined);
  }
}

export async function getAdminProfile(userId: string, accessToken: string): Promise<AdminProfile> {
  const rows = await supabaseRequest<AdminProfile[]>(
    `/rest/v1/admin_users?select=user_id,email,display_name,role,is_active&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    { method: 'GET' },
    accessToken,
  );
  const profile = rows[0];
  if (!profile || profile.user_id !== userId || !profile.is_active) {
    throw new Error('এই অ্যাকাউন্টের Admin access সক্রিয় নেই।');
  }
  return profile;
}
