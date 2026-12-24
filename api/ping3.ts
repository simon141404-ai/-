import { serviceConfig } from '../server/supabaseAdmin';

export async function GET(): Promise<Response> {
  return Response.json({ marker: 'ping3-imports-server', config: typeof serviceConfig });
}
