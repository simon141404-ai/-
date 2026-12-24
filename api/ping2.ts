export async function GET(): Promise<Response> {
  return Response.json({ marker: 'ping2-self-contained', node: process.version });
}
