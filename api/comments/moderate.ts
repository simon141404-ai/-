/**
 * /api/comments/moderate — admin queue for reader comments.
 *
 * GET  ?status=pending|approved|rejected   list for moderation
 * PATCH { id, status }                     approve or reject
 */

import { isAdminRequest, serviceConfig, type ServiceConfig } from '../../server/supabaseAdmin';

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) return json({ ok: false, code: 'server-not-configured' }, 503);
  if (!(await isAdminRequest(config, req.headers.get('authorization')))) {
    return json({ ok: false, code: 'forbidden' }, 403);
  }

  const status = new URL(req.url).searchParams.get('status') || 'pending';
  if (!['pending', 'approved', 'rejected'].includes(status)) return json({ ok: false, code: 'invalid-status' }, 400);

  try {
    const response = await fetch(
      `${config.url}/rest/v1/post_comments?status=eq.${status}&select=id,post_id,author_name,body,status,created_at&order=created_at.desc&limit=100`,
      { headers: headers(config), signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      if (detail.includes('42P01') || detail.includes('PGRST205')) return json({ ok: true, ready: false, comments: [] });
      return json({ ok: false, code: 'list-failed' }, 502);
    }
    return json({ ok: true, ready: true, comments: await response.json() });
  } catch (error) {
    console.error(`[comments] moderation list threw: ${error instanceof Error ? error.message : error}`);
    return json({ ok: false, code: 'list-failed' }, 502);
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
