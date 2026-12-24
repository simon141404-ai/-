export async function GET(): Promise<Response> {
  const out: Record<string, unknown> = {
    node: process.version,
    hasServiceKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    hasUrl: Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
  };
  for (const name of ['supabaseAdmin', 'email', 'newsletter']) {
    try {
      const mod = (await import(`../server/${name}`)) as Record<string, unknown>;
      out[name] = Object.keys(mod).slice(0, 6);
    } catch (error) {
      out[name + 'Error'] = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
  }
  return Response.json(out);
}
