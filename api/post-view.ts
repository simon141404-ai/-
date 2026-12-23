/**
 * Counts one open of a published post and answers with the stored total.
 *
 * The browser cannot run increment_post_view() itself: the function is granted
 * to service_role only. This route holds the server key, calls the RPC (which
 * bumps both public.post_views and, once the post_views_total migration is
 * applied, public.posts.views) and returns the total so the page can paint the
 * authoritative number instead of guessing.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Json = Record<string, unknown>;

function config() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    '';
  return { url, key };
}

function headers(key: string): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

/** Reads posts.views when the column exists; null keeps the daily aggregate in charge. */
async function readStoredTotal(url: string, key: string, postId: string): Promise<number | null> {
  try {
    const response = await fetch(
      `${url}/rest/v1/posts?select=views&id=eq.${encodeURIComponent(postId)}&limit=1`,
      { headers: headers(key), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    const rows = (await response.json()) as Json[];
    const value = rows[0]?.views;
    return typeof value === 'number' ? value : null;
  } catch {
    return null;
  }
}

async function readDailyTotal(url: string, key: string, postId: string): Promise<number | null> {
  try {
    const response = await fetch(
      `${url}/rest/v1/post_views?select=view_count&post_id=eq.${encodeURIComponent(postId)}`,
      { headers: headers(key), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    const rows = (await response.json()) as Json[];
    return rows.reduce((sum, row) => sum + Number(row.view_count || 0), 0);
  } catch {
    return null;
  }
}

export async function POST(req: Request): Promise<Response> {
  const { url, key } = config();
  if (!url || !key) {
    return Response.json({ error: 'not-configured' }, { status: 503 });
  }

  let postId = '';
  try {
    const body = (await req.json()) as { postId?: unknown };
    postId = typeof body.postId === 'string' ? body.postId : '';
  } catch {
    return Response.json({ error: 'invalid-body' }, { status: 400 });
  }
  if (!UUID_RE.test(postId)) {
    return Response.json({ error: 'invalid-post-id' }, { status: 400 });
  }

  try {
    const increment = await fetch(`${url}/rest/v1/rpc/increment_post_view`, {
      method: 'POST',
      headers: headers(key),
      body: JSON.stringify({ target_post_id: postId }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!increment.ok) {
      const detail = (await increment.text()).slice(0, 200);
      return Response.json({ error: 'increment-failed', detail }, { status: 502 });
    }
  } catch {
    return Response.json({ error: 'increment-failed' }, { status: 502 });
  }

  const stored = await readStoredTotal(url, key, postId);
  const views = stored ?? (await readDailyTotal(url, key, postId));
  if (views === null) {
    return Response.json({ error: 'total-unavailable' }, { status: 502 });
  }
  return Response.json({ views }, { headers: { 'Cache-Control': 'no-store' } });
}
