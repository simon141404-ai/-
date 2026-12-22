import type { AdminSession } from '../types';

/**
 * Local Preview Authentication Service
 * Uses Web Crypto SHA-256 salted hashing and expiring session tokens.
 * Production deployments should authenticate exclusively via Supabase Auth
 * with server-side RLS (see /supabase/migrations/001_schema.sql).
 */

const SESSION_KEY = 'porishor_admin_session_v1';
const CREDENTIAL_KEY = 'porishor_admin_cred_v1';
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const LOCAL_PREVIEW_AUTH_ENABLED = import.meta.env.DEV;

export const DEFAULT_DEMO_EMAIL = 'admin@porishor.example';
export const DEFAULT_DEMO_PASS = 'Porishor#2026';

interface StoredCredential {
  email: string;
  displayName: string;
  role: 'owner' | 'editor';
  salt: string;
  hash: string;
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function ensureCredential(): Promise<StoredCredential> {
  try {
    const raw = localStorage.getItem(CREDENTIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredCredential;
      if (parsed?.email && parsed?.salt && parsed?.hash) return parsed;
    }
  } catch {}

  const salt = 'porishor_local_salt_v1';
  const hash = await sha256Hex(`${salt}:${DEFAULT_DEMO_PASS}`);
  const cred: StoredCredential = {
    email: DEFAULT_DEMO_EMAIL,
    displayName: 'সম্পাদক (মালিক)',
    role: 'owner',
    salt,
    hash,
  };
  try {
    localStorage.setItem(CREDENTIAL_KEY, JSON.stringify(cred));
  } catch {}
  return cred;
}

export function getAdminSession(): AdminSession | null {
  // Browser-only demo sessions are never accepted in production builds.
  if (!LOCAL_PREVIEW_AUTH_ENABLED) return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AdminSession;
    if (!session?.token || Date.now() > session.expiresAt) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function isAdminAuthenticated(): boolean {
  return getAdminSession() !== null;
}

export async function loginAdmin(email: string, password: string): Promise<{ ok: boolean; error?: string; session?: AdminSession }> {
  if (!LOCAL_PREVIEW_AUTH_ENABLED) {
    return { ok: false, error: 'প্রোডাকশনে অ্যাডমিন লগইন এখনো Supabase Auth-এর সঙ্গে সংযুক্ত নয়। নিরাপদ authentication সংযুক্ত না করা পর্যন্ত এই সুবিধা বন্ধ রাখা হয়েছে।' };
  }

  const trimmedEmail = email.trim().toLowerCase();
  if (!trimmedEmail || !password) {
    return { ok: false, error: 'ইমেইল ও পাসওয়ার্ড উভয়ই প্রয়োজন।' };
  }

  const cred = await ensureCredential();
  const attemptedHash = await sha256Hex(`${cred.salt}:${password}`);
  if (trimmedEmail !== cred.email.toLowerCase() || attemptedHash !== cred.hash) {
    return { ok: false, error: 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' };
  }

  const tokenBytes = new Uint8Array(24);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const session: AdminSession = {
    email: cred.email,
    displayName: cred.displayName,
    role: cred.role,
    token,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {}

  return { ok: true, session };
}

export function logoutAdmin(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

export async function isSupabaseConfigured(): Promise<boolean> {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}
