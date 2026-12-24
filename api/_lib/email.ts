/**
 * One place that sends mail, with three interchangeable providers.
 *
 * Order of preference: Resend (HTTP) → Brevo (HTTP) → SMTP. The first provider
 * with credentials wins. When none is configured we return a typed result
 * instead of throwing, so the caller can still store the subscriber and tell
 * the visitor the truth, while the server log names the missing variables.
 */

export type EmailProvider = 'resend' | 'brevo' | 'smtp' | 'none';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type SendResult =
  | { status: 'sent'; provider: EmailProvider; id?: string }
  | { status: 'skipped'; reason: 'not-configured'; missing: string[] }
  | { status: 'failed'; provider: EmailProvider; error: string };

const FROM_FALLBACK = 'onboarding@resend.dev';

export function emailFromAddress(): string {
  const explicit = (process.env.NEWSLETTER_FROM_EMAIL || process.env.EMAIL_FROM || '').trim();
  if (explicit) return explicit;
  const site = (process.env.VITE_SITE_URL || 'https://porishor.vercel.app').replace(/^https?:\/\//, '');
  return `পরিসর <no-reply@${site}>`;
}

export function emailFromName(): string {
  return (process.env.NEWSLETTER_FROM_NAME || 'পরিসর').trim();
}

export function activeProvider(): EmailProvider {
  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.BREVO_API_KEY) return 'brevo';
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return 'smtp';
  return 'none';
}

export function missingEmailVariables(): string[] {
  switch (activeProvider()) {
    case 'resend':
      return [];
    case 'brevo':
      return [];
    case 'smtp':
      return [];
    default:
      return ['RESEND_API_KEY', 'BREVO_API_KEY', 'SMTP_HOST/SMTP_USER/SMTP_PASS'];
  }
}

function splitFrom(from: string): { name: string; email: string } {
  const match = from.match(/^(.*)<([^>]+)>$/);
  if (match) return { name: match[1].trim().replace(/^"|"$/g, ''), email: match[2].trim() };
  return { name: emailFromName(), email: from.trim() };
}

function plainTextFromHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

async function sendWithResend(message: EmailMessage): Promise<SendResult> {
  const from = splitFrom(emailFromAddress());
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: from.email === FROM_FALLBACK ? `পরিসর <${FROM_FALLBACK}>` : `${from.name} <${from.email}>`,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text || plainTextFromHtml(message.html),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    return { status: 'failed', provider: 'resend', error: `${response.status}: ${(await response.text()).slice(0, 300)}` };
  }
  const body = (await response.json().catch(() => ({}))) as { id?: string };
  return { status: 'sent', provider: 'resend', id: body.id };
}

async function sendWithBrevo(message: EmailMessage): Promise<SendResult> {
  const from = splitFrom(emailFromAddress());
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': String(process.env.BREVO_API_KEY),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: from.name, email: from.email },
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text || plainTextFromHtml(message.html),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    return { status: 'failed', provider: 'brevo', error: `${response.status}: ${(await response.text()).slice(0, 300)}` };
  }
  const body = (await response.json().catch(() => ({}))) as { messageId?: string };
  return { status: 'sent', provider: 'brevo', id: body.messageId };
}

async function sendWithSmtp(message: EmailMessage): Promise<SendResult> {
  const from = splitFrom(emailFromAddress());
  const port = Number(process.env.SMTP_PORT || 587);
  try {
    const nodemailer = await import('nodemailer').catch(() => null);
    if (!nodemailer) {
      return {
        status: 'failed',
        provider: 'smtp',
        error: 'nodemailer is not installed on the server; run npm install nodemailer',
      };
    }
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    const info = await transport.sendMail({
      from: `"${from.name}" <${from.email}>`,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text || plainTextFromHtml(message.html),
    });
    return { status: 'sent', provider: 'smtp', id: info.messageId };
  } catch (error) {
    return { status: 'failed', provider: 'smtp', error: error instanceof Error ? error.message : String(error) };
  }
}

/** Sends one message and never throws; every failure is logged with its cause. */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const provider = activeProvider();
  if (provider === 'none') {
    console.error(
      '[newsletter] no email provider configured — set RESEND_API_KEY, BREVO_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS to send mail. Missing: ' +
        missingEmailVariables().join(', '),
    );
    return { status: 'skipped', reason: 'not-configured', missing: missingEmailVariables() };
  }

  try {
    const result =
      provider === 'resend'
        ? await sendWithResend(message)
        : provider === 'brevo'
          ? await sendWithBrevo(message)
          : await sendWithSmtp(message);
    if (result.status === 'failed') {
      console.error(`[newsletter] ${provider} rejected ${message.to}: ${result.error}`);
    }
    return result;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[newsletter] ${provider} threw while sending to ${message.to}: ${detail}`);
    return { status: 'failed', provider, error: detail };
  }
}
