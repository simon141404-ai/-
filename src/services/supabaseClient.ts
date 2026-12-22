type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: { id: string; email?: string };
};

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const SESSION_KEY = 'porishor_supabase_session_v1';

export const isSupabaseConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_KEY);

export function readSupabaseSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SupabaseSession;
    if (!session.access_token || !session.refresh_token || !session.user?.id) return null;
    if (session.expires_at && Date.now() > session.expires_at) {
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

export async function supabaseRequest<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  if (!isSupabaseConfigured()) throw new Error('Supabase environment variables are not configured.');
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY!,
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });
  const body = await response.text();
  const data = body ? JSON.parse(body) : null;
  if (!response.ok) {
    throw new Error(data?.msg || data?.message || data?.error_description || data?.hint || data?.details || 'Supabase request failed.');
  }
  return data as T;
}

export async function signInWithPassword(email: string, password: string): Promise<SupabaseSession> {
  const session = await supabaseRequest<SupabaseSession>(
    '/auth/v1/token?grant_type=password',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );
  saveSupabaseSession({
    ...session,
    expires_at: session.expires_at ?? (Date.now() + (session.expires_in ?? 3600) * 1000),
  });
  return session;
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

export async function getAdminProfile(userId: string, accessToken: string): Promise<{
  user_id: string; email: string; display_name: string; role: 'owner' | 'editor'; is_active: boolean;
}> {
  const rows = await supabaseRequest<Array<{
    user_id: string; email: string; display_name: string; role: 'owner' | 'editor'; is_active: boolean;
  }>>(
    `/rest/v1/admin_users?select=user_id,email,display_name,role,is_active&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    { method: 'GET' },
    accessToken,
  );
  const profile = rows[0];
  if (!profile || !profile.is_active) throw new Error('এই অ্যাকাউন্টের Admin access সক্রিয় নেই।');
  return profile;
}
