/**
 * GET /api/newsletter/status
 *
 * Small diagnostic for the runbook: says which mail provider the server found,
 * whether unsubscribe links can be signed, and whether the subscriber table
 * answers. No addresses and no counts are exposed.
 */

import { activeProvider, missingEmailVariables } from '../../server/email';
import { serviceConfig } from '../../server/supabaseAdmin';

export async function GET(): Promise<Response> {
  const provider = activeProvider();
  const config = serviceConfig();
  let table: 'ok' | 'missing' | 'unknown' = 'unknown';

  if (config) {
    try {
      const response = await fetch(`${config.url}/rest/v1/newsletter_subscribers?select=id&limit=1`, {
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Prefer: 'count=exact',
        },
        signal: AbortSignal.timeout(8_000),
      });
      table = response.ok ? 'ok' : 'missing';
    } catch {
      table = 'unknown';
    }
  }

  return Response.json(
    {
      ok: Boolean(config) && table === 'ok',
      database: config ? table : 'not-configured',
      emailProvider: provider,
      emailConfigured: provider !== 'none',
      missingEmailVariables: provider === 'none' ? missingEmailVariables() : [],
      unsubscribeSigning: Boolean(process.env.NEWSLETTER_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY),
      digestTokenConfigured: Boolean(process.env.NEWSLETTER_ADMIN_TOKEN),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
