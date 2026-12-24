/**
 * Newsletter tokens and mail templates.
 *
 * The unsubscribe token is an HMAC of the address, not a stored column, so a
 * link keeps working before and after any migration, survives re-subscribing,
 * and cannot be guessed by walking ids. Rotating NEWSLETTER_SECRET (or the
 * service role key when the secret is unset) invalidates old links.
 */

const encoder = new TextEncoder();

function tokenSecret(): string {
  const secret = process.env.NEWSLETTER_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  return atob(padded);
}

export function encodeEmail(email: string): string {
  return toBase64Url(encoder.encode(email.trim().toLowerCase()));
}

export function decodeEmail(value: string): string {
  try {
    return new TextDecoder().decode(Uint8Array.from(fromBase64Url(value), (c) => c.charCodeAt(0))).trim().toLowerCase();
  } catch {
    return '';
  }
}

export async function unsubscribeToken(email: string): Promise<string> {
  const secret = tokenSecret();
  if (!secret) throw new Error('NEWSLETTER_SECRET or SUPABASE_SERVICE_ROLE_KEY is required to sign unsubscribe links');
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(email.trim().toLowerCase()));
  return toBase64Url(new Uint8Array(signature).slice(0, 16));
}

export async function verifyUnsubscribeToken(email: string, token: string): Promise<boolean> {
  if (!email || !token) return false;
  const expected = await unsubscribeToken(email);
  if (expected.length !== token.length) return false;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) {
    mismatch |= expected.charCodeAt(index) ^ token.charCodeAt(index);
  }
  return mismatch === 0;
}

/** Request origin wins over env so links always point at the host that sent the mail. */
export function siteOrigin(requestOrigin?: string): string {
  const fromRequest = (requestOrigin || '').replace(/\/+$/, '');
  if (fromRequest && /^https?:\/\//.test(fromRequest)) return fromRequest;
  return (process.env.VITE_SITE_URL || 'https://porishor.vercel.app').replace(/\/+$/, '');
}

export async function unsubscribeUrl(email: string, requestOrigin?: string): Promise<string> {
  const token = await unsubscribeToken(email);
  return `${siteOrigin(requestOrigin)}/api/newsletter/unsubscribe?e=${encodeURIComponent(encodeEmail(email))}&t=${encodeURIComponent(token)}`;
}

const GREEN = '#1B5E43';

function layout(title: string, bodyHtml: string, footerNote: string): string {
  return `<!doctype html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#F5F3EE;font-family:'Hind Siliguri','Noto Sans Bengali',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1C1E;">
  <div style="max-width:560px;margin:0 auto;padding:32px 20px;">
    <div style="background:#FFFFFF;border:1px solid #E6E2D9;border-radius:18px;padding:28px 26px;">
      <div style="font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${GREEN};margin-bottom:18px;">পরিসর</div>
      ${bodyHtml}
    </div>
    <p style="margin:18px 4px 0;font-size:11.5px;line-height:1.7;color:#7A776F;">${footerNote}</p>
  </div>
</body></html>`;
}

export function welcomeEmail(email: string, unsubscribeLink: string, origin?: string): { subject: string; html: string; text: string } {
  const subject = 'পরিসরে স্বাগতম — নতুন লেখা পৌঁছে যাবে আপনার ইনবক্সে';
  const html = layout(
    subject,
    `
    <h1 style="margin:0 0 12px;font-size:21px;line-height:1.45;">আপনি যুক্ত হয়েছেন</h1>
    <p style="margin:0 0 14px;font-size:14px;line-height:1.75;color:#3A3A3C;">
      ধন্যবাদ। নতুন প্রবন্ধ প্রকাশিত হলে সরাসরি আপনার ইনবক্সে পৌঁছে যাবে — কোনো সাপ্তাহিক স্প্যাম নয়, শুধু পড়ার মতো লেখা।
    </p>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.75;color:#3A3A3C;">
      এর মধ্যে সাইটে গিয়ে আজকের লেখাগুলো পড়ে দেখতে পারেন।
    </p>
    <a href="${siteOrigin(origin)}" style="display:inline-block;background:${GREEN};color:#FFFFFF;text-decoration:none;font-size:13.5px;font-weight:600;padding:11px 22px;border-radius:999px;">পরিসর পড়ুন</a>
    <p style="margin:22px 0 0;font-size:11.5px;line-height:1.7;color:#7A776F;">
      এই তালিকায় যুক্ত হয়েছেন <strong style="color:#3A3A3C;">${email}</strong> ঠিকানা দিয়ে।
    </p>`,
    `কোনো সময় বন্ধ করতে চাইলে <a href="${unsubscribeLink}" style="color:${GREEN};">এক ক্লিকে আনসাবস্ক্রাইব করুন</a>।`,
  );
  const text = [
    'পরিসরে স্বাগতম।',
    '',
    'নতুন প্রবন্ধ প্রকাশিত হলে সরাসরি আপনার ইনবক্সে পৌঁছে যাবে।',
    `পড়ুন: ${siteOrigin(origin)}`,
    '',
    `যুক্ত হয়েছেন: ${email}`,
    `আনসাবস্ক্রাইব: ${unsubscribeLink}`,
  ].join('\n');
  return { subject, html, text };
}

export interface DigestArticle {
  title: string;
  excerpt: string;
  url: string;
  cover?: string | null;
}

export function digestEmail(
  articles: DigestArticle[],
  unsubscribeLink: string,
  origin?: string,
): { subject: string; html: string; text: string } {
  const subject =
    articles.length === 1 ? `নতুন লেখা: ${articles[0].title}` : `পরিসরে নতুন ${articles.length}টি লেখা`;
  const cards = articles
    .map(
      (article) => `
      <div style="border-top:1px solid #EFECE4;padding:18px 0 4px;">
        ${article.cover ? `<img src="${article.cover}" alt="" width="100%" style="display:block;width:100%;height:auto;border-radius:12px;margin-bottom:12px;" />` : ''}
        <h2 style="margin:0 0 8px;font-size:17px;line-height:1.5;">
          <a href="${article.url}" style="color:#1C1C1E;text-decoration:none;">${article.title}</a>
        </h2>
        <p style="margin:0 0 12px;font-size:13.5px;line-height:1.75;color:#3A3A3C;">${article.excerpt}</p>
        <a href="${article.url}" style="font-size:13px;font-weight:600;color:${GREEN};text-decoration:none;">পড়া শুরু করুন →</a>
      </div>`,
    )
    .join('');
  const html = layout(
    subject,
    `<h1 style="margin:0 0 6px;font-size:20px;line-height:1.45;">${articles.length === 1 ? 'নতুন লেখা প্রকাশিত' : 'নতুন লেখা প্রকাশিত হয়েছে'}</h1>
     <p style="margin:0 0 8px;font-size:13px;color:#7A776F;">পরিসরের সাম্প্রতিক সংযোজন</p>
     ${cards}`,
    `এই ইমেইলটি পরিসরের নিউজলেটার তালিকায় থাকায় পেয়েছেন। <a href="${unsubscribeLink}" style="color:${GREEN};">আনসাবস্ক্রাইব</a>।`,
  );
  const text = [
    ...articles.map((article) => `${article.title}\n${article.excerpt}\n${article.url}\n`),
    `আনসাবস্ক্রাইব: ${unsubscribeLink}`,
  ].join('\n');
  return { subject, html, text };
}

export function unsubscribePage(state: 'done' | 'invalid' | 'not-found', email = '', origin?: string): string {
  const copy =
    state === 'done'
      ? {
          title: 'আনসাবস্ক্রাইব সম্পন্ন',
          body: email
            ? `${email} ঠিকানাটি নিউজলেটার তালিকা থেকে সরানো হয়েছে। আর কোনো নিউজলেটার ইমেইল পাবেন না।`
            : 'আপনার ঠিকানাটি নিউজলেটার তালিকা থেকে সরানো হয়েছে।',
          tone: GREEN,
        }
      : state === 'not-found'
        ? {
            title: 'তালিকায় পাওয়া যায়নি',
            body: 'এই ঠিকানাটি এখন সক্রিয় নিউজলেটার তালিকায় নেই। ইতিমধ্যেই আনসাবস্ক্রাইব হয়ে থাকতে পারে।',
            tone: '#7A776F',
          }
        : {
            title: 'লিংকটি কাজ করছে না',
            body: 'আনসাবস্ক্রাইব লিংকটি অসম্পূর্ণ বা পুরোনো। সাইট থেকে আবার সাবস্ক্রাইব করে নতুন লিংক নিতে পারেন, অথবা আমাদের লিখুন।',
            tone: '#B3261E',
          };
  return `<!doctype html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${copy.title} — পরিসর</title>
<meta name="robots" content="noindex"></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F5F3EE;font-family:'Hind Siliguri','Noto Sans Bengali',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1C1E;padding:24px;">
  <div style="max-width:460px;width:100%;background:#FFFFFF;border:1px solid #E6E2D9;border-radius:18px;padding:30px 26px;text-align:center;">
    <div style="font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${GREEN};margin-bottom:16px;">পরিসর</div>
    <h1 style="margin:0 0 10px;font-size:20px;line-height:1.5;color:${copy.tone};">${copy.title}</h1>
    <p style="margin:0 0 22px;font-size:14px;line-height:1.8;color:#3A3A3C;">${copy.body}</p>
    <a href="${siteOrigin(origin)}" style="display:inline-block;background:${GREEN};color:#FFFFFF;text-decoration:none;font-size:13.5px;font-weight:600;padding:11px 24px;border-radius:999px;">সাইটে ফিরে যান</a>
  </div>
</body></html>`;
}
