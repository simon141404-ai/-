import type { AdminSession } from '../types';
import {
  getAdminProfile,
  getValidSupabaseSession,
  isSupabaseConfigured,
  readSupabaseSession,
  saveSupabaseSession,
  signInWithPassword,
  signOutSupabase,
} from './supabaseClient';

const SESSION_TTL_MS = 1000 * 60 * 60 * 8;
const LOCAL_PREVIEW_AUTH_ENABLED = import.meta.env.DEV;
const LOCAL_SESSION_KEY = 'porishor_admin_session_v1';

export const DEFAULT_DEMO_EMAIL = 'admin@porishor.example';
export const DEFAULT_DEMO_PASS = 'Porishor#2026';

export function getAdminSession(): AdminSession | null {
  if (LOCAL_PREVIEW_AUTH_ENABLED && !isSupabaseConfigured()) {
    try {
      const raw = sessionStorage.getItem(LOCAL_SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as AdminSession;
      if (!session?.token || Date.now() > session.expiresAt) {
        sessionStorage.removeItem(LOCAL_SESSION_KEY);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  const remote = readSupabaseSession();
  if (!remote?.admin_profile || remote.expires_at <= Date.now()) return null;
  return {
    email: remote.admin_profile.email,
    displayName: remote.admin_profile.display_name,
    role: remote.admin_profile.role,
    token: remote.access_token,
    expiresAt: remote.expires_at || Date.now() + SESSION_TTL_MS,
  };
}

/** Refreshes an existing Auth session and revalidates the server-side admin profile. */
export async function restoreAdminSession(): Promise<void> {
  if (!isSupabaseConfigured()) return;

  let remote;
  try {
    remote = await getValidSupabaseSession();
  } catch {
    // Only a dead token ends the session; a reader account must stay signed in.
    await signOutSupabase().catch(() => undefined);
    return;
  }
  if (!remote) return;

  try {
    const profile = await getAdminProfile(remote.user.id, remote.access_token);
    if (profile.email.toLowerCase() !== (remote.user.email || profile.email).toLowerCase()) {
      throw new Error('অ্যাকাউন্টের ইমেইল যাচাই করা যায়নি।');
    }
    saveSupabaseSession({
      ...remote,
      admin_profile: {
        email: profile.email,
        display_name: profile.display_name,
        role: profile.role,
      },
    });
  } catch {
    // A reader account has no admin row: drop the admin badge, keep the session.
    if (remote.admin_profile) saveSupabaseSession({ ...remote, admin_profile: undefined });
  }
}

export function isAdminAuthenticated(): boolean {
  return getAdminSession() !== null;
}

export async function loginAdmin(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; session?: AdminSession }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return { ok: false, error: 'ইমেইল ও পাসওয়ার্ড উভয়ই প্রয়োজন।' };
  }

  if (LOCAL_PREVIEW_AUTH_ENABLED && !isSupabaseConfigured()) {
    if (normalizedEmail !== DEFAULT_DEMO_EMAIL || password !== DEFAULT_DEMO_PASS) {
      return { ok: false, error: 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' };
    }
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes).map((value) => value.toString(16).padStart(2, '0')).join('');
    const session: AdminSession = {
      email: DEFAULT_DEMO_EMAIL,
      displayName: 'সম্পাদক (মালিক)',
      role: 'owner',
      token,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
    return { ok: true, session };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase environment variables configure করা হয়নি।' };
  }

  try {
    const remote = await signInWithPassword(normalizedEmail, password);
    const profile = await getAdminProfile(remote.user.id, remote.access_token);
    if (profile.email.toLowerCase() !== normalizedEmail) {
      throw new Error('অ্যাকাউন্টের ইমেইল যাচাই করা যায়নি।');
    }

    const authenticatedSession = {
      ...remote,
      admin_profile: {
        email: profile.email,
        display_name: profile.display_name,
        role: profile.role,
      },
    };
    saveSupabaseSession(authenticatedSession);
    const session: AdminSession = {
      email: profile.email,
      displayName: profile.display_name,
      role: profile.role,
      token: remote.access_token,
      expiresAt: remote.expires_at,
    };
    return { ok: true, session };
  } catch (error) {
    await signOutSupabase().catch(() => undefined);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'লগইন ব্যর্থ হয়েছে।',
    };
  }
}

export function logoutAdmin(): void {
  if (LOCAL_PREVIEW_AUTH_ENABLED && !isSupabaseConfigured()) {
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
    return;
  }
  void signOutSupabase();
}
