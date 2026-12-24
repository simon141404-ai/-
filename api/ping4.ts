import { serviceConfig } from './_lib/supabaseAdmin.js';

export async function GET(): Promise<Response> {
  return Response.json({ marker: 'ping4-js-extension', config: typeof serviceConfig });
}
