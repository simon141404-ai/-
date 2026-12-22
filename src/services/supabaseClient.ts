type AdminProfile = {
  user_id: string;
  email: string;
  display_name: string;
  role: 'owner' | 'editor';
  is_active: boolean;
};

type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number; // milliseconds since epoch in this client
  expires_in?: number;
  token_type?: string;
  user: { id: string; email?: string };
  admin_profile?: Pick<AdminProfile, 'email' | 'display_name' | 'role'>;
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
const SESSION_KEY = 'porishor_supabase_session_v1';

export const isSupabaseConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_KEY);

export function readSupabaseSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SupabaseSession;
    if (!session.access_token || !session.refresh_token || !session.user?.id) return null;
    if (session.expires_at && Date.now() > session.expires_at + 60_000) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveSupabaseSession(session: SupabaseSession): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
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
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase environment variables are not configured.');
  }

  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY!,
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }

  if (!response.ok) throw new Error(getErrorMessage(data));
  return data as T;
}

export async function signInWithPassword(email: string, password: string): Promise<SupabaseSession> {
  const response = await supabaseRequest<SupabaseSession>(
    '/auth/v1/token?grant_type=password',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );

  const session: SupabaseSession = {
    ...response,
    expires_at: response.expires_at ? response.expires_at * 1000 : Date.now() + (response.expires_in ?? 3600) * 1000,
  };
  saveSupabaseSession(session);
  return session;
}

let refreshInFlight: Promise<SupabaseSession | null> | null = null;

export async function refreshSupabaseSession(): Promise<SupabaseSession | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const session = readSupabaseSession();
    if (!session?.refresh_token) return null;
    try {
      const response = await supabaseRequest<SupabaseSession>(
        '/auth/v1/token?grant_type=refresh_token',
        { method: 'POST', body: JSON.stringify({ refresh_token: session.refresh_token }) },
      );
      const refreshed: SupabaseSession = {
        ...response,
        expires_at: response.expires_at ? response.expires_at * 1000 : Date.now() + (response.expires_in ?? 3600) * 1000,
        admin_profile: session.admin_profile,
      };
      saveSupabaseSession(refreshed);
      return refreshed;
    } catch {
      localStorage.removeItem(SESSION_KEY);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function signOutSupabase(): Promise<void> {
  const session = readSupabaseSession();
  try {
    if (session) {
      await supabaseRequest('/auth/v1/logout', { method: 'POST' }, session.access_token);
    }
  } finally {
    localStorage.removeItem(SESSION_KEY);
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
