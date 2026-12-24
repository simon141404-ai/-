/**
 * GET /api/newsletter/unsubscribe?e=<base64url email>&t=<hmac>
 *
 * One click from the mail footer. Answers with a small branded page so the
 * subscriber never sees raw JSON. POST is accepted too, for providers that
 * probe links with a POST (some corporate mail scanners do).
 */

import { decodeEmail, siteOrigin, unsubscribePage, verifyUnsubscribeToken } from '../../server/newsletter';
import { deactivateSubscriber, serviceConfig } from '../../server/supabaseAdmin';

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const origin = siteOrigin(url.origin);

  const config = serviceConfig();
  if (!config) {
    console.error('[newsletter] unsubscribe hit without SUPABASE_SERVICE_ROLE_KEY / SUPABASE_URL');
    return html(unsubscribePage('invalid', '', origin), 503);
  }

  const encoded = url.searchParams.get('e') || '';
  const token = url.searchParams.get('t') || '';
  const email = decodeEmail(encoded);

  if (!email || !token) return html(unsubscribePage('invalid', '', origin), 400);

  let valid = false;
  try {
    valid = await verifyUnsubscribeToken(email, token);
  } catch (error) {
    console.error(`[newsletter] cannot verify unsubscribe token: ${error instanceof Error ? error.message : error}`);
    return html(unsubscribePage('invalid', '', origin), 500);
  }
  if (!valid) return html(unsubscribePage('invalid', '', origin), 400);

  try {
    const changed = await deactivateSubscriber(config, email);
    return html(unsubscribePage(changed ? 'done' : 'not-found', email, origin));
  } catch (error) {
    console.error(`[newsletter] unsubscribe for ${email} failed: ${error instanceof Error ? error.message : error}`);
    return html(unsubscribePage('invalid', '', origin), 502);
  }
}

export async function GET(req: Request): Promise<Response> {
  return handle(req);
}

export async function POST(req: Request): Promise<Response> {
  return handle(req);
}
