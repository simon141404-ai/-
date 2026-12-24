/**
 * Server-only helpers for the newsletter routes.
 *
 * Every request runs with the service role key so the routes can touch
 * public.newsletter_subscribers, which has no public read policy. The key never
 * reaches the browser: only /api/* sees it.
 */

export interface ServiceConfig {
  url: string;
  key: string;
}

export function serviceConfig(): ServiceConfig | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, key };
}

function serviceHeaders(key: string, prefer = 'return=representation'): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: prefer,
  };
}

export type SubscriberRow = {
  id: string;
  email: string;
  source: string | null;
  is_active: boolean;
  subscribed_at: string;
  unsubscribed_at: string | null;
};

/** Fetches one subscriber by email. Returns null when the table has no row. */
export async function findSubscriber(config: ServiceConfig, email: string): Promise<SubscriberRow | null> {
  const response = await fetch(
    `${config.url}/rest/v1/newsletter_subscribers?select=id,email,source,is_active,subscribed_at,unsubscribed_at&email=eq.${encodeURIComponent(email)}&limit=1`,
    { headers: serviceHeaders(config.key), signal: AbortSignal.timeout(8_000) },
  );
  if (!response.ok) {
    throw new Error(`subscriber lookup failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  }
  const rows = (await response.json()) as SubscriberRow[];
  return rows[0] ?? null;
}

export async function insertSubscriber(
  config: ServiceConfig,
  email: string,
  source: string,
): Promise<SubscriberRow> {
  const response = await fetch(`${config.url}/rest/v1/newsletter_subscribers`, {
    method: 'POST',
    headers: serviceHeaders(config.key),
    body: JSON.stringify({ email, source, is_active: true, unsubscribed_at: null }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`subscriber insert failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  }
  const rows = (await response.json()) as SubscriberRow[];
  if (!rows[0]) throw new Error('subscriber insert returned no row');
  return rows[0];
}

export async function reactivateSubscriber(config: ServiceConfig, id: string): Promise<void> {
  const response = await fetch(`${config.url}/rest/v1/newsletter_subscribers?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: serviceHeaders(config.key, 'return=minimal'),
    body: JSON.stringify({ is_active: true, unsubscribed_at: null }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`subscriber reactivate failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  }
}

export async function deactivateSubscriber(config: ServiceConfig, email: string): Promise<boolean> {
  const response = await fetch(
    `${config.url}/rest/v1/newsletter_subscribers?email=eq.${encodeURIComponent(email)}&is_active=eq.true`,
    {
      method: 'PATCH',
      headers: serviceHeaders(config.key, 'return=representation'),
      body: JSON.stringify({ is_active: false, unsubscribed_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(8_000),
    },
  );
  if (!response.ok) {
    throw new Error(`subscriber deactivate failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  }
  const rows = (await response.json()) as SubscriberRow[];
  return rows.length > 0;
}

export async function listActiveSubscribers(config: ServiceConfig): Promise<SubscriberRow[]> {
  const response = await fetch(
    `${config.url}/rest/v1/newsletter_subscribers?select=id,email,is_active,subscribed_at&is_active=eq.true&order=subscribed_at.asc`,
    { headers: serviceHeaders(config.key), signal: AbortSignal.timeout(15_000) },
  );
  if (!response.ok) {
    throw new Error(`subscriber list failed (${response.status}): ${(await response.text()).slice(0, 200)}`);
  }
  return (await response.json()) as SubscriberRow[];
}

/** The one account allowed to hold CMS privileges; mirrors OWNER_ADMIN_EMAIL in the app. */
const OWNER_ADMIN_EMAIL = 'simon141.404@gmail.com';

/** True when the caller presents a Supabase session belonging to the owner admin profile. */
export async function isAdminRequest(config: ServiceConfig, authorization: string | null): Promise<boolean> {
  const token = (authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  try {
    const userResponse = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!userResponse.ok) return false;
    const user = (await userResponse.json()) as { id?: string; email?: string };
    if (!user.id) return false;
    // The admin_users row alone is not enough: only the owner address may act as admin.
    if ((user.email || '').trim().toLowerCase() !== OWNER_ADMIN_EMAIL) return false;
    const profileResponse = await fetch(
      `${config.url}/rest/v1/admin_users?select=role,is_active&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      { headers: serviceHeaders(config.key), signal: AbortSignal.timeout(8_000) },
    );
    if (!profileResponse.ok) return false;
    const rows = (await profileResponse.json()) as Array<{ role?: string; is_active?: boolean }>;
    return Boolean(rows[0]?.role && rows[0].is_active !== false);
  } catch {
    return false;
  }
}
