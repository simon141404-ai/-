/**
 * POST /api/newsletter/digest
 *
 * Admin trigger: mails one article (or the newest few) to every active
 * subscriber. Two accepted callers:
 *   • a signed-in admin (Supabase session in the Authorization header), or
 *   • a machine caller presenting NEWSLETTER_ADMIN_TOKEN as x-admin-token.
 *
 * Body: { "postId": "<uuid>" } or { "latest": 3 } or { "dryRun": true }.
 */

import { sendEmail } from '../../server/email';
import { digestEmail, siteOrigin, unsubscribeUrl, type DigestArticle } from '../../server/newsletter';
import { isAdminRequest, listActiveSubscribers, serviceConfig } from '../../server/supabaseAdmin';

interface PostRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_image_url: string | null;
  published_at: string | null;
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function toDigestArticle(post: PostRow, origin: string): DigestArticle {
  return {
    title: escapeHtml(post.title),
    excerpt: escapeHtml((post.excerpt || '').slice(0, 240)),
    url: `${siteOrigin(origin)}/post/${encodeURIComponent(post.slug)}`,
    cover: post.cover_image_url,
  };
}

export async function POST(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) {
    console.error('[newsletter] digest needs SUPABASE_SERVICE_ROLE_KEY / SUPABASE_URL');
    return json({ ok: false, code: 'server-not-configured' }, 503);
  }

  const machineToken = process.env.NEWSLETTER_ADMIN_TOKEN || '';
  const presented = req.headers.get('x-admin-token') || '';
  const machineAllowed = Boolean(machineToken) && presented === machineToken;
  if (!machineAllowed) {
    const admin = await isAdminRequest(config, req.headers.get('authorization'));
    if (!admin) return json({ ok: false, code: 'forbidden' }, 403);
  }

  let body: { postId?: unknown; latest?: unknown; dryRun?: unknown } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    /* empty body means "latest 1" */
  }

  const limit = Math.min(Math.max(Number(body.latest) || 1, 1), 5);
  const filters = [`status=eq.published`, 'select=id,slug,title,excerpt,cover_image_url,published_at', 'order=published_at.desc', `limit=${limit}`];
  if (typeof body.postId === 'string' && body.postId) filters.push(`id=eq.${encodeURIComponent(body.postId)}`);

  let posts: PostRow[] = [];
  try {
    const response = await fetch(`${config.url}/rest/v1/posts?${filters.join('&')}`, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      console.error(`[newsletter] digest could not read posts: ${detail}`);
      return json({ ok: false, code: 'post-lookup-failed', detail }, 502);
    }
    posts = (await response.json()) as PostRow[];
  } catch (error) {
    return json({ ok: false, code: 'post-lookup-failed', detail: String(error) }, 502);
  }

  if (!posts.length) return json({ ok: false, code: 'no-published-post' }, 404);

  const requestOrigin = new URL(req.url).origin;
  const articles = posts.map((post) => toDigestArticle(post, requestOrigin));
  const subscribers = await listActiveSubscribers(config);

  if (body.dryRun === true) {
    return json({ ok: true, dryRun: true, recipients: subscribers.length, articles });
  }
  if (!subscribers.length) return json({ ok: true, sent: 0, failed: 0, recipients: 0, articles });

  let sent = 0;
  const failures: Array<{ email: string; error: string }> = [];
  let skippedReason: string | undefined;

  for (const subscriber of subscribers) {
    try {
      const unsubscribeLink = await unsubscribeUrl(subscriber.email, requestOrigin);
      const message = digestEmail(articles, unsubscribeLink, requestOrigin);
      const result = await sendEmail({ to: subscriber.email, ...message });
      if (result.status === 'sent') {
        sent += 1;
      } else if (result.status === 'skipped') {
        skippedReason = `missing: ${result.missing.join(', ')}`;
        break;
      } else {
        failures.push({ email: subscriber.email, error: result.error });
      }
    } catch (error) {
      failures.push({ email: subscriber.email, error: error instanceof Error ? error.message : String(error) });
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  return json({
    ok: true,
    recipients: subscribers.length,
    sent,
    failed: failures.length,
    skippedReason,
    failures: failures.slice(0, 10),
    articles,
  });
}

export function GET(): Response {
  return json({ ok: false, code: 'method-not-allowed' }, 405);
}
