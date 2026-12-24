/**
 * /api/profile — the signed-in reader's own profile row.
 *
 * GET   returns display name, avatar and email
 * PATCH { displayName?, avatarUrl? } updates the reader_profiles row
 *
 * The row is written with the reader's own token so Postgres RLS keeps proving
 * that a reader can only touch their own profile.
 */

import { findSubscriber, serviceConfig, type ServiceConfig } from '../server/supabaseAdmin';

interface ProfileRow {
  user_id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function authHeaders(token: string, anon: string): HeadersInit {
  return { apikey: anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function resolveViewer(
  config: ServiceConfig,
  authorization: string | null,
): Promise<{ token: string; anon: string; id: string; email: string } | null> {
  const token = (authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const anon = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || config.key;
  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: anon, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return null;
  const user = (await response.json()) as { id?: string; email?: string };
  if (!user.id) return null;
  return { token, anon, id: user.id, email: user.email || '' };
}

export async function GET(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);
  const viewer = await resolveViewer(config, req.headers.get('authorization'));
  if (!viewer) return json({ ok: false, code: 'sign-in-required' }, 401);

  try {
    const response = await fetch(
      `${config.url}/rest/v1/reader_profiles?user_id=eq.${viewer.id}&select=user_id,email,display_name,avatar_url&limit=1`,
      { headers: authHeaders(viewer.token, viewer.anon), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return json({ ok: false, code: 'read-failed' }, 502);
    const rows = (await response.json()) as ProfileRow[];
    const row = rows[0];
    const subscriber = await findSubscriber(config, viewer.email).catch(() => null);
    return json({
      ok: true,
      profile: {
        displayName: row?.display_name || viewer.email.split('@')[0] || 'পাঠক',
        avatarUrl: row?.avatar_url || '',
        email: row?.email || viewer.email,
        newsletter: Boolean(subscriber?.is_active),
      },
    });
  } catch (error) {
    console.error(`[profile] read threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'read-failed' }, 502);
  }
}

export async function PATCH(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);
  const viewer = await resolveViewer(config, req.headers.get('authorization'));
  if (!viewer) return json({ ok: false, code: 'sign-in-required' }, 401);

  let payload: { displayName?: unknown; avatarUrl?: unknown };
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return json({ ok: false, code: 'invalid-body' }, 400);
  }

  const patch: Record<string, string | null> = {};
  if (typeof payload.displayName === 'string') {
    const name = payload.displayName.trim();
    if (name.length < 2 || name.length > 60) {
      return json({ ok: false, code: 'invalid-name', message: 'নাম ২–৬০ অক্ষরের মধ্যে হতে হবে।' }, 400);
    }
    patch.display_name = name;
  }
  if (typeof payload.avatarUrl === 'string') {
    const url = payload.avatarUrl.trim();
    if (url && !/^https:\/\/[^\s]+$/i.test(url)) {
      return json({ ok: false, code: 'invalid-avatar', message: 'ছবির লিংক https:// দিয়ে শুরু হতে হবে।' }, 400);
    }
    patch.avatar_url = url || null;
  }
  if (!Object.keys(patch).length) return json({ ok: false, code: 'nothing-to-update' }, 400);

  try {
    const response = await fetch(`${config.url}/rest/v1/reader_profiles?on_conflict=user_id`, {
      method: 'POST',
      headers: {
        ...authHeaders(viewer.token, viewer.anon),
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify([{ user_id: viewer.id, email: viewer.email, ...patch }]),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      console.error(`[profile] update failed: ${detail}`);
      return json({ ok: false, code: 'update-failed', message: 'প্রোফাইল সংরক্ষণ করা যায়নি।' }, 502);
    }
    const rows = (await response.json()) as ProfileRow[];
    return json({
      ok: true,
      profile: {
        displayName: rows[0]?.display_name || '',
        avatarUrl: rows[0]?.avatar_url || '',
        email: rows[0]?.email || viewer.email,
      },
    });
  } catch (error) {
    console.error(`[profile] update threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'update-failed' }, 502);
  }
}
