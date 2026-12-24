/** GET /api/comments/mine — the signed-in reader's own comments, newest first. */

import { serviceConfig, type ServiceConfig } from '../../server/supabaseAdmin';

function headers(config: ServiceConfig): HeadersInit {
  return { apikey: config.key, Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' };
}

export async function GET(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return Response.json({ ok: false, code: 'server-not-configured' }, { status: 503 });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return Response.json({ ok: false, code: 'sign-in-required' }, { status: 401 });

  const anon = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || config.key;
  const userResponse = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: anon, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!userResponse.ok) return Response.json({ ok: false, code: 'sign-in-required' }, { status: 401 });
  const user = (await userResponse.json()) as { id?: string };
  if (!user.id) return Response.json({ ok: false, code: 'sign-in-required' }, { status: 401 });

  try {
    const response = await fetch(
      `${config.url}/rest/v1/post_comments?user_id=eq.${user.id}&select=id,post_id,body,status,created_at,posts(slug,title)&order=created_at.desc&limit=100`,
      { headers: headers(config), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      if (detail.includes('42P01') || detail.includes('PGRST205')) return Response.json({ ok: true, ready: false, comments: [] });
      return Response.json({ ok: false, code: 'list-failed' }, { status: 502 });
    }
    const rows = (await response.json()) as Array<{
      id: string;
      post_id: string;
      body: string;
      status: string;
      created_at: string;
      posts?: { slug?: string; title?: string } | null;
    }>;
    return Response.json(
      {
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
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error(`[comments] mine threw: ${error instanceof Error ? error.message : error}`);
    return Response.json({ ok: false, code: 'list-failed' }, { status: 502 });
  }
}
