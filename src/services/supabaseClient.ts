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

export type AuthErrorCode =
  | 'invalid-email'
  | 'weak-password'
  | 'invalid-credentials'
  | 'account-exists'
  | 'rate-limit'
  | 'invalid-otp'
  | 'mail-unavailable'
  | 'confirm-email'
  | 'network'
  | 'unknown';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

const NETWORK_MESSAGE = 'নেটওয়ার্ক সমস্যা — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।';

/** Maps raw GoTrue wording onto a Bangla message the reader can act on. */
function toAuthError(raw: string, fallback: string): AuthError {
  const text = raw || '';
  if (/over_email_send_rate_limit|email rate limit|rate limit|too many/i.test(text)) {
    return new AuthError('rate-limit', 'একটু আগেই কোড পাঠানো হয়েছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।');
  }
  if (/email_address_not_authorized|email address not authorized/i.test(text)) {
    return new AuthError(
      'mail-unavailable',
      'এই ঠিকানায় এখনই মেইল পাঠানো যাচ্ছে না। পাসওয়ার্ড দিয়ে প্রবেশ করুন, অথবা অ্যাডমিনকে মেইল সার্ভার (SMTP) সেটআপ করতে বলুন।',
    );
  }
  if (/email_address_invalid|invalid email|email.*invalid/i.test(text)) {
    return new AuthError('invalid-email', 'ইমেইল ঠিকানাটি সঠিক নয় — অন্য ঠিকানা দিয়ে চেষ্টা করুন।');
  }
  if (/otp_expired|token has expired|invalid.*token|token.*invalid/i.test(text)) {
    return new AuthError('invalid-otp', 'কোডটি ভুল বা মেয়াদোত্তীর্ণ। নতুন কোড নিয়ে আবার চেষ্টা করুন।');
  }
  if (/invalid login credentials|invalid_grant|invalid password/i.test(text)) {
    return new AuthError('invalid-credentials', 'ইমেইল বা পাসওয়ার্ড ঠিক নয়।');
  }
  if (/user already registered|already registered|already exists/i.test(text)) {
    return new AuthError('account-exists', 'এই ইমেইলে অ্যাকাউন্ট আছে — পাসওয়ার্ড দিয়ে প্রবেশ করুন।');
  }
  if (/email not confirmed/i.test(text)) {
    return new AuthError('confirm-email', 'ইমেইলটি এখনো যাচাই হয়নি — মেইলে পাঠানো লিংকে ক্লিক করে আবার প্রবেশ করুন।');
  }
  if (/signups? not allowed|signup is disabled/i.test(text)) {
    return new AuthError('unknown', 'নতুন অ্যাকাউন্ট তৈরি এখন বন্ধ আছে। পরে আবার চেষ্টা করুন।');
  }
  if (/failed to fetch|network|load failed|timeout/i.test(text)) {
    return new AuthError('network', NETWORK_MESSAGE);
  }
  return new AuthError('unknown', fallback);
}

/** Best-effort reader_profiles row so comments and the profile page carry a name. */
async function ensureReaderProfile(session: SupabaseSession): Promise<void> {
  const meta = (session.user as { user_metadata?: Record<string, string> }).user_metadata || {};
  const displayName = (meta.display_name || meta.full_name || meta.name || '').trim();
  const payload: Record<string, string> = {
    user_id: session.user.id,
    email: session.user.email || '',
  };
  if (displayName) payload.display_name = displayName;
  await supabaseRequest(
    '/rest/v1/reader_profiles?on_conflict=user_id',
    {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(payload),
    },
    session.access_token,
  ).catch(() => undefined);
}

function acceptSession(response: SupabaseSession): SupabaseSession {
  const session = normalizeSession(response);
  saveSupabaseSession(session);
  void ensureReaderProfile(session);
  return session;
}

/** Sends a Supabase email OTP (6-digit code) for a reader account. */
export async function sendReaderEmailOtp(email: string): Promise<void> {
  const redirectTo = encodeURIComponent(`${window.location.origin}/`);
  try {
    await supabaseRequest(`/auth/v1/otp?redirect_to=${redirectTo}`, {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), create_user: true }),
    });
  } catch (error) {
    throw toAuthError(
      error instanceof Error ? error.message : String(error),
      'কোড পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।',
    );
  }
}

/** Verifies a Supabase email OTP and persists the authenticated reader session. */
export async function verifyReaderEmailOtp(email: string, token: string): Promise<SupabaseSession> {
  const code = token.replace(/\D/g, '');
  if (code.length !== 6) throw new AuthError('invalid-otp', '৬ সংখ্যার কোডটি সম্পূর্ণ লিখুন।');
  try {
    const response = await supabaseRequest<SupabaseSession>('/auth/v1/verify', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), token: code, type: 'email' }),
    });
    return acceptSession(response);
  } catch (error) {
    throw toAuthError(error instanceof Error ? error.message : String(error), 'কোড যাচাই করা যায়নি। আবার চেষ্টা করুন।');
  }
}

export async function signInWithPassword(email: string, password: string): Promise<SupabaseSession> {
  try {
    const response = await supabaseRequest<SupabaseSession>(
      '/auth/v1/token?grant_type=password',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    );
    return acceptSession(response);
  } catch (error) {
    throw toAuthError(error instanceof Error ? error.message : String(error), 'প্রবেশ করা যায়নি। আবার চেষ্টা করুন।');
  }
}

type ReaderAuthReply = {
  ok?: boolean;
  code?: string;
  message?: string;
  session?: SupabaseSession;
};

const SERVER_ERROR_CODES: Record<string, AuthErrorCode> = {
  'invalid-email': 'invalid-email',
  'weak-password': 'weak-password',
  'account-exists': 'account-exists',
  'invalid-credentials': 'invalid-credentials',
  'too-many-attempts': 'rate-limit',
};

/** Signs in against GoTrue directly, used when the /api/reader-auth route is absent. */
async function directPasswordSignIn(email: string, password: string): Promise<SupabaseSession> {
  return signInWithPassword(email.trim().toLowerCase(), password);
}

/**
 * Creates the account straight from the browser. Supabase only returns a session
 * here when email confirmation is off, so a confirmation mail is reported as such.
 */
async function directPasswordSignUp(
  email: string,
  password: string,
  displayName?: string,
): Promise<SupabaseSession> {
  const { url, key } = getSupabaseConfig();
  let response: Response;
  try {
    response = await fetch(`${url}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        data: displayName ? { display_name: displayName, full_name: displayName } : undefined,
      }),
    });
  } catch {
    throw new AuthError('network', NETWORK_MESSAGE);
  }
  const data = (await response.json().catch(() => null)) as (SupabaseSession & { session?: unknown }) | null;
  if (!response.ok) {
    throw toAuthError(getErrorMessage(data), 'অ্যাকাউন্ট তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।');
  }
  if (!data?.access_token || !data?.refresh_token) {
    throw new AuthError(
      'confirm-email',
      'অ্যাকাউন্ট তৈরি হয়েছে — ইমেইলে পাঠানো যাচাইয়ের লিংকে ক্লিক করে তারপর প্রবেশ করুন।',
    );
  }
  return acceptSession(data);
}

async function readerPasswordRequest(
  action: 'signin' | 'signup',
  email: string,
  password: string,
  displayName?: string,
): Promise<SupabaseSession> {
  const normalizedEmail = email.trim().toLowerCase();
  let reply: ReaderAuthReply | null = null;
  let status = 0;
  try {
    const response = await fetch('/api/reader-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, email: normalizedEmail, password, displayName }),
    });
    status = response.status;
    reply = (await response.json().catch(() => null)) as ReaderAuthReply | null;
  } catch {
    reply = null;
  }

  if (status >= 200 && status < 300 && reply?.ok && reply.session) {
    return acceptSession(reply.session);
  }
  // A missing or unconfigured API route must not block the reader: talk to GoTrue instead.
  const routeUnavailable = !reply || status === 404 || status === 405 || status === 503;
  if (!routeUnavailable && reply) {
    throw new AuthError(
      SERVER_ERROR_CODES[reply.code || ''] || 'unknown',
      reply.message || 'প্রবেশ করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।',
    );
  }
  return action === 'signin'
    ? directPasswordSignIn(normalizedEmail, password)
    : directPasswordSignUp(normalizedEmail, password, displayName);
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
