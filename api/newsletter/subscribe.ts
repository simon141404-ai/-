/**
 * POST /api/newsletter/subscribe
 *
 * Accepts any valid address from any provider — no domain allow/deny list.
 * Stores the row with the service role (the table has no public read policy),
 * reactivates a previously unsubscribed address, and sends the welcome mail
 * with a one-click unsubscribe link. A duplicate active address answers 409 so
 * the card can say "already subscribed" without looking like an error.
 */

import { sendEmail } from '../../server/email';
import { unsubscribeUrl, welcomeEmail } from '../../server/newsletter';
import {
  findSubscriber,
  insertSubscriber,
  reactivateSubscriber,
  serviceConfig,
  type SubscriberRow,
} from '../../server/supabaseAdmin';

const EMAIL_RE = /^[^\s@,;:<>()[\]\\]+@[^\s@,;:<>()[\]\\]+\.[a-z]{2,}$/i;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function normalizeEmail(input: unknown): string {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}

export async function POST(req: Request): Promise<Response> {
  const config = serviceConfig();
  if (!config) {
    console.error('[newsletter] SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL is missing on the server');
    return json({ ok: false, code: 'server-not-configured' }, 503);
  }

  let payload: { email?: unknown; source?: unknown };
  try {
    payload = (await req.json()) as { email?: unknown; source?: unknown };
  } catch {
    return json({ ok: false, code: 'invalid-body' }, 400);
  }

  const email = normalizeEmail(payload.email);
  const source = payload.source === 'footer' || payload.source === 'homepage' ? payload.source : 'footer';

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, code: 'invalid-email', message: 'সঠিক ইমেইল ঠিকানা লিখুন।' }, 400);
  }

  let subscriber: SubscriberRow;
  let reactivated = false;
  try {
    const existing = await findSubscriber(config, email);
    if (existing?.is_active) {
      return json(
        {
          ok: true,
          code: 'already-subscribed',
          message: 'আপনি ইতিমধ্যেই সাবস্ক্রাইব করেছেন।',
          email: existing.email,
        },
        409,
      );
    }
    if (existing) {
      await reactivateSubscriber(config, existing.id);
      subscriber = { ...existing, is_active: true, unsubscribed_at: null };
      reactivated = true;
    } else {
      subscriber = await insertSubscriber(config, email, source);
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[newsletter] could not store ${email}: ${detail}`);
    return json({ ok: false, code: 'store-failed' }, 502);
  }

  let emailStatus: 'sent' | 'skipped' | 'failed' = 'failed';
  let emailDetail: string | undefined;
  try {
    const origin = new URL(req.url).origin;
    const unsubscribeLink = await unsubscribeUrl(email, origin);
    const message = welcomeEmail(email, unsubscribeLink, origin);
    const result = await sendEmail({ to: email, ...message });
    emailStatus = result.status;
    if (result.status === 'failed') emailDetail = result.error;
    if (result.status === 'skipped') emailDetail = `missing: ${result.missing.join(', ')}`;
  } catch (error) {
    emailDetail = error instanceof Error ? error.message : String(error);
    console.error(`[newsletter] welcome mail for ${email} failed: ${emailDetail}`);
  }

  return json({
    ok: true,
    code: reactivated ? 'reactivated' : 'subscribed',
    message: reactivated
      ? 'আপনার সাবস্ক্রিপশন আবার চালু হয়েছে।'
      : 'ধন্যবাদ! নতুন লেখা সরাসরি আপনার ইনবক্সে পৌঁছে যাবে।',
    email: subscriber.email,
    welcomeEmail: emailStatus,
    welcomeEmailDetail: emailDetail,
  });
}

export function GET(): Response {
  return json({ ok: false, code: 'method-not-allowed' }, 405);
}
