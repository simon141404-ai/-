/**
 * /api/comments — reader comments on an article.
 *
 * GET    ?postId=<uuid>          public list of visible comments
 * GET    ?mine=1                 the signed-in reader's own comments
 * GET    ?all=1                  admin moderation feed (every status)
 * POST   { postId, body }        signed-in reader creates a comment
 * PATCH  { id, status }          admin approves or rejects one
 * DELETE ?id=<uuid>              the author (or an admin) removes one
 *
 * Reads and writes run with the service role so the table can stay closed to
 * anonymous clients; the caller's Supabase session decides who they are.
 */

import { isAdminRequest, serviceConfig, type ServiceConfig } from '../_lib/supabaseAdmin.js';

interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  author_name: string;
  body: string;
  status: string;
  created_at: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BODY_MIN = 2;
const BODY_MAX = 2000;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function headers(config: ServiceConfig, prefer = 'return=representation'): HeadersInit {
  return {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    'Content-Type': 'application/json',
    Prefer: prefer,
  };
}

async function readViewer(
  config: ServiceConfig,
  authorization: string | null,
): Promise<{ id: string; email: string; name: string } | null> {
  const token = (authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const anon = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || config.key;
  try {
    const response = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return null;
    const user = (await response.json()) as {
      id?: string;
      email?: string;
      user_metadata?: { full_name?: string; name?: string };
    };
    if (!user.id) return null;
    const profile = await fetch(
      `${config.url}/rest/v1/reader_profiles?select=display_name&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      { headers: headers(config), signal: AbortSignal.timeout(8_000) },
    );
    const rows = profile.ok ? ((await profile.json()) as Array<{ display_name?: string }>) : [];
    const name =
      rows[0]?.display_name ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      (user.email || 'পাঠক').split('@')[0];
    return { id: user.id, email: user.email || '', name };
  } catch {
    return null;
  }
}

async function listMine(config: ServiceConfig, req: Request): Promise<Response> {
  const viewer = await readViewer(config, req.headers.get('authorization'));
  if (!viewer) return json({ ok: false, code: 'sign-in-required' }, 401);
  try {
    const response = await fetch(
      `${config.url}/rest/v1/post_comments?user_id=eq.${viewer.id}&select=id,post_id,body,status,created_at,posts(slug,title)&order=created_at.desc&limit=100`,
      { headers: headers(config), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      if (detail.includes('42P01') || detail.includes('PGRST205')) return json({ ok: true, ready: false, comments: [] });
      return json({ ok: false, code: 'list-failed' }, 502);
    }
    const rows = (await response.json()) as Array<
      CommentRow & { posts?: { slug?: string; title?: string } | null }
    >;
    return json({
      ok: true,
      ready: true,
      comments: rows.map((row) => ({
        id: row.id,
        postId: row.post_id,
        body: row.body,
        status: row.status,
        createdAt: row.created_at,
        postSlug: row.posts?.slug || '',
        postTitle: row.posts?.title || '',
      })),
    });
  } catch (error) {
    console.error(`[comments] mine threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'list-failed' }, 502);
  }
}

export async function GET(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);

  const params = new URL(req.url).searchParams;
  if (params.get('mine') === '1') return listMine(config, req);

  if (params.get('all') === '1') {
    if (!(await isAdminRequest(config, req.headers.get('authorization')))) {
      return json({ ok: false, code: 'forbidden' }, 403);
    }
    try {
      const response = await fetch(
        `${config.url}/rest/v1/post_comments?select=id,post_id,author_name,body,status,created_at&order=created_at.desc&limit=200`,
        { headers: headers(config), signal: AbortSignal.timeout(8_000) },
      );
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 200);
        if (detail.includes('42P01') || detail.includes('PGRST205')) {
          return json({ ok: true, comments: [], ready: false }, 200);
        }
        console.error(`[comments] admin feed failed: ${detail}`);
        return json({ ok: false, code: 'list-failed' }, 502);
      }
      const rows = (await response.json()) as CommentRow[];
      return json({
        ok: true,
        ready: true,
        comments: rows.map((row) => ({
          id: row.id,
          postId: row.post_id,
          authorName: row.author_name,
          body: row.body,
          status: row.status,
          createdAt: row.created_at,
        })),
      });
    } catch (error) {
      console.error(`[comments] admin feed threw: ${error instanceof Error ? error.message : error}`);
      return json({ ok: false, code: 'list-failed' }, 502);
    }
  }

  const postId = params.get('postId') || '';
  if (!UUID_RE.test(postId)) return json({ ok: false, code: 'invalid-post-id' }, 400);

  try {
    const response = await fetch(
      `${config.url}/rest/v1/post_comments?post_id=eq.${postId}&status=eq.approved&select=id,post_id,user_id,author_name,body,status,created_at&order=created_at.asc&limit=200`,
      { headers: headers(config), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      // A missing table is a deployment state, not a reader error.
      if (detail.includes('42P01') || detail.includes('PGRST205')) {
        console.warn('[comments] public.post_comments does not exist yet — run supabase/migrations');
        return json({ ok: true, comments: [], ready: false }, 200);
      }
      console.error(`[comments] list failed: ${detail}`);
      return json({ ok: false, code: 'list-failed' }, 502);
    }
    const comments = (await response.json()) as CommentRow[];
    return json({
      ok: true,
      ready: true,
      comments: comments.map((comment) => ({
        id: comment.id,
        authorName: comment.author_name,
        body: comment.body,
        createdAt: comment.created_at,
      })),
    });
  } catch (error) {
    console.error(`[comments] list threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'list-failed' }, 502);
  }
}

export async function POST(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);

  const viewer = await readViewer(config, req.headers.get('authorization'));
  if (!viewer) return json({ ok: false, code: 'sign-in-required', message: 'মন্তব্য করতে আগে সাইন-ইন করুন।' }, 401);

  let payload: { postId?: unknown; body?: unknown };
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return json({ ok: false, code: 'invalid-body' }, 400);
  }

  const postId = typeof payload.postId === 'string' ? payload.postId : '';
  const text = typeof payload.body === 'string' ? payload.body.trim() : '';
  if (!UUID_RE.test(postId)) return json({ ok: false, code: 'invalid-post-id' }, 400);
  if (text.length < BODY_MIN || text.length > BODY_MAX) {
    return json({ ok: false, code: 'invalid-length', message: `মন্তব্য ${BODY_MIN}–${BODY_MAX} অক্ষরের মধ্যে লিখুন।` }, 400);
  }

  const requireApproval = process.env.COMMENTS_REQUIRE_APPROVAL === '1';
  try {
    const response = await fetch(`${config.url}/rest/v1/post_comments`, {
      method: 'POST',
      headers: headers(config),
      body: JSON.stringify({
        post_id: postId,
        user_id: viewer.id,
        author_name: viewer.name.slice(0, 60),
        author_email: viewer.email,
        body: text,
        status: requireApproval ? 'pending' : 'approved',
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      console.error(`[comments] insert failed: ${detail}`);
      if (detail.includes('42P01') || detail.includes('PGRST205')) {
        return json({ ok: false, code: 'not-ready', message: 'মন্তব্য সিস্টেম এখনো প্রস্তুত নয়।' }, 503);
      }
      return json({ ok: false, code: 'insert-failed' }, 502);
    }
    const rows = (await response.json()) as CommentRow[];
    const saved = rows[0];
    return json(
      {
        ok: true,
        pending: saved?.status === 'pending',
        comment: saved
          ? { id: saved.id, authorName: saved.author_name, body: saved.body, createdAt: saved.created_at }
          : null,
      },
      201,
    );
  } catch (error) {
    console.error(`[comments] insert threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'insert-failed' }, 502);
  }
}

export async function PATCH(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);
  if (!(await isAdminRequest(config, req.headers.get('authorization')))) {
    return json({ ok: false, code: 'forbidden' }, 403);
  }

  let payload: { id?: unknown; status?: unknown };
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    return json({ ok: false, code: 'invalid-body' }, 400);
  }
  const id = typeof payload.id === 'string' ? payload.id : '';
  const status = typeof payload.status === 'string' ? payload.status : '';
  if (!UUID_RE.test(id) || !['approved', 'rejected', 'pending'].includes(status)) {
    return json({ ok: false, code: 'invalid-request' }, 400);
  }

  try {
    const response = await fetch(`${config.url}/rest/v1/post_comments?id=eq.${id}`, {
      method: 'PATCH',
      headers: headers(config),
      body: JSON.stringify({ status }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return json({ ok: false, code: 'update-failed' }, 502);
    return json({ ok: true, id, status });
  } catch (error) {
    console.error(`[comments] moderate threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'update-failed' }, 502);
  }
}

export async function DELETE(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);

  const viewer = await readViewer(config, req.headers.get('authorization'));
  if (!viewer) return json({ ok: false, code: 'sign-in-required' }, 401);

  const id = new URL(req.url).searchParams.get('id') || '';
  if (!UUID_RE.test(id)) return json({ ok: false, code: 'invalid-id' }, 400);

  const admin = await isAdminRequest(config, req.headers.get('authorization'));
  const filter = admin ? `id=eq.${id}` : `id=eq.${id}&user_id=eq.${viewer.id}`;
  try {
    const response = await fetch(`${config.url}/rest/v1/post_comments?${filter}`, {
      method: 'DELETE',
      headers: headers(config, 'return=representation'),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return json({ ok: false, code: 'delete-failed' }, 502);
    const rows = (await response.json()) as CommentRow[];
    if (!rows.length) return json({ ok: false, code: 'not-found-or-not-yours' }, 403);
    return json({ ok: true });
  } catch (error) {
    console.error(`[comments] delete threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'delete-failed' }, 502);
  }
}
