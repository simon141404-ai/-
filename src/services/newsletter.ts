/**
 * Newsletter subscribe call from the browser.
 *
 * The route lives in /api/newsletter/subscribe so the service role key never
 * reaches the page. During local `vite dev` there is no serverless runtime, so
 * a failed fetch falls back to the browser store and the UI says so.
 */

export type NewsletterSubscribeCode =
  | 'subscribed'
  | 'reactivated'
  | 'already-subscribed'
  | 'invalid-email'
  | 'store-failed'
  | 'server-not-configured'
  | 'offline';

export interface NewsletterSubscribeResult {
  code: NewsletterSubscribeCode;
  message: string;
  welcomeEmail?: 'sent' | 'skipped' | 'failed';
  offline?: boolean;
}

const LOCAL_KEY = 'porishor_newsletter_emails_v1';

export const NEWSLETTER_EMAIL_RE = /^[^\s@,;:<>()[\]\\]+@[^\s@,;:<>()[\]\\]+\.[a-z]{2,}$/i;

function readLocal(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

export async function subscribeNewsletter(
  email: string,
  source: 'footer' | 'homepage' = 'footer',
): Promise<NewsletterSubscribeResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !NEWSLETTER_EMAIL_RE.test(normalized)) {
    return { code: 'invalid-email', message: 'সঠিক ইমেইল ঠিকানা লিখুন।' };
  }

  let response: Response;
  try {
    response = await fetch('/api/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalized, source }),
    });
  } catch {
    const existing = readLocal();
    if (existing.includes(normalized)) {
      return { code: 'already-subscribed', message: 'আপনি ইতিমধ্যেই সাবস্ক্রাইব করেছেন।', offline: true };
    }
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify([...existing, normalized]));
    } catch {
      return { code: 'offline', message: 'এই মুহূর্তে সাবস্ক্রিপশন সংরক্ষণ করা যাচ্ছে না। আবার চেষ্টা করুন।' };
    }
    return {
      code: 'subscribed',
      message: 'এই ব্রাউজারে সংরক্ষিত হয়েছে (লোকাল প্রিভিউ)।',
      offline: true,
    };
  }

  const payload = (await response.json().catch(() => ({}))) as {
    code?: NewsletterSubscribeCode;
    message?: string;
    welcomeEmail?: 'sent' | 'skipped' | 'failed';
  };

  if (response.ok || response.status === 409) {
    return {
      code: payload.code || (response.status === 409 ? 'already-subscribed' : 'subscribed'),
      message: payload.message || 'ধন্যবাদ!',
      welcomeEmail: payload.welcomeEmail,
    };
  }

  const messages: Record<string, string> = {
    'invalid-email': 'সঠিক ইমেইল ঠিকানা লিখুন।',
    'store-failed': 'তালিকায় যোগ করা যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    'server-not-configured': 'সাবস্ক্রিপশন সার্ভার এখনো প্রস্তুত নয়। একটু পরে চেষ্টা করুন।',
  };
  return {
    code: payload.code || 'store-failed',
    message: messages[payload.code || 'store-failed'] || 'সাবস্ক্রিপশন যোগ করা যায়নি। আবার চেষ্টা করুন।',
  };
}
