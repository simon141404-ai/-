/**
 * POST /api/reader-auth — reader accounts with an email and a password.
 *
 * Email one-time codes depend on a working mail provider, so this route is the
 * path that always works: it creates the auth user with the service role key
 * (confirmed on the spot, no mail round trip) and hands back a real session.
 *
 * body { action: 'signup' | 'signin', email, password, displayName? }
 *
 * Passwords are forwarded to GoTrue and never logged.
 */

import { serviceConfig, type ServiceConfig } from './_lib/supabaseAdmin.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const THROTTLE_WINDOW_MS = 5 * 60 * 1000;
const THROTTLE_MAX_ATTEMPTS = 12;
const attempts = new Map<string, number[]>();

interface ReaderAuthBody {
  action?: unknown;
  email?: unknown;
  password?: unknown;
  displayName?: unknown;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function serviceHeaders(key: string): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
}

/** Best-effort per-instance throttle; a cold start resets it, which is fine. */
function isThrottled(clientKey: string): boolean {
  const now = Date.now();
  const recent = (attempts.get(clientKey) || []).filter((at) => now - at < THROTTLE_WINDOW_MS);
  recent.push(now);
  attempts.set(clientKey, recent);
  if (attempts.size > 500) {
    for (const [key, hits] of attempts) {
      if (!hits.some((at) => now - at < THROTTLE_WINDOW_MS)) attempts.delete(key);
    }
  }
  return recent.length > THROTTLE_MAX_ATTEMPTS;
}

async function passwordSession(
  config: ServiceConfig,
  email: string,
  password: string,
): Promise<Record<string, unknown> | null> {
  const response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: serviceHeaders(config.key),
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    console.error(`[reader-auth] password grant failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
    return null;
  }
  return (await response.json()) as Record<string, unknown>;
}

export async function POST(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);

  const clientKey = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anonymous';
  if (isThrottled(clientKey)) {
    return json(
      { ok: false, code: 'too-many-attempts', message: 'অনেকবার চেষ্টা হয়েছে — পাঁচ মিনিট পর আবার চেষ্টা করুন।' },
      429,
    );
  }

  let body: ReaderAuthBody;
  try {
    body = (await req.json()) as ReaderAuthBody;
  } catch {
    return json({ ok: false, code: 'invalid-body' }, 400);
  }

  const action = body.action === 'signup' ? 'signup' : body.action === 'signin' ? 'signin' : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 60) : '';

  if (!action) return json({ ok: false, code: 'invalid-action' }, 400);
  if (!EMAIL_RE.test(email)) {
    return json({ ok: false, code: 'invalid-email', message: 'সঠিক ইমেইল ঠিকানা লিখুন।' }, 400);
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return json({ ok: false, code: 'weak-password', message: 'পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।' }, 400);
  }

  if (action === 'signup') {
    const created = await fetch(`${config.url}/auth/v1/admin/users`, {
      method: 'POST',
      headers: serviceHeaders(config.key),
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: displayName ? { display_name: displayName, full_name: displayName } : undefined,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!created.ok) {
      const detail = await created.text();
      if (created.status === 422 || /already|registered|exists/i.test(detail)) {
        return json(
          { ok: false, code: 'account-exists', message: 'এই ইমেইলে অ্যাকাউন্ট আছে — পাসওয়ার্ড দিয়ে প্রবেশ করুন।' },
          409,
        );
      }
      console.error(`[reader-auth] signup failed (${created.status}): ${detail.slice(0, 200)}`);
      return json(
        { ok: false, code: 'signup-failed', message: 'অ্যাকাউন্ট তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।' },
        502,
      );
    }
  }

  const session = await passwordSession(config, email, password);
  if (!session) {
    return json(
      {
        ok: false,
        code: 'invalid-credentials',
        message:
          action === 'signup'
            ? 'অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু প্রবেশ করা যায়নি — পাসওয়ার্ড দিয়ে সাইন-ইন করুন।'
            : 'ইমেইল বা পাসওয়ার্ড ঠিক নয়।',
      },
      401,
    );
  }

  return json({ ok: true, session });
}
