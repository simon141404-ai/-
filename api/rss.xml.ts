export async function GET(req: Request): Promise<Response> {
  const origin = new URL(req.url).origin;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const apiKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !apiKey) {
    return new Response('RSS feed is not configured.', { status: 503 });
  }

  const query = new URLSearchParams({
    select: 'id,slug,title,summary,published_at,author_name',
    status: 'eq.published',
    order: 'published_at.desc',
    limit: '200',
  });

  let posts: Array<Record<string, unknown>>;
  try {
    const response = await fetch(
      supabaseUrl.replace(/\/+$/, '') + '/rest/v1/posts?' + query.toString(),
      {
        headers: {
          apikey: apiKey,
          Authorization: 'Bearer ' + apiKey,
        },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!response.ok) {
      return new Response('Unable to load RSS articles.', { status: 502 });
    }
    posts = (await response.json()) as Array<Record<string, unknown>>;
  } catch {
    return new Response('Unable to load RSS articles.', { status: 502 });
  }

  const escapeXml = (value: unknown) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const items = posts
    .filter((post) => typeof post.slug === 'string' && typeof post.title === 'string')
    .map((post) => {
      const link = origin + '/post/' + encodeURIComponent(String(post.slug));
      const publishedAt = String(post.published_at || '');
      const parsedDate = new Date(publishedAt);
      const pubDate = Number.isNaN(parsedDate.getTime())
        ? new Date(0).toUTCString()
        : parsedDate.toUTCString();

      return `<item>
<title>${escapeXml(post.title)}</title>
<link>${escapeXml(link)}</link>
<guid isPermaLink="true">${escapeXml(link)}</guid>
<pubDate>${escapeXml(pubDate)}</pubDate>
<description>${escapeXml(post.summary)}</description>
<author>${escapeXml(post.author_name)}</author>
</item>`;
    })
    .join('\n');

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>পরিসর — বাংলা প্রবন্ধ</title>
<link>${origin}</link>
<description>পরিসরের সর্বশেষ প্রকাশিত বাংলা প্রবন্ধ ও লেখা।</description>
<language>bn-BD</language>
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
<atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml" />
${items}
</channel>
</rss>`;

  return new Response(feed, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'content-disposition': 'attachment; filename="porishor-rss.xml"',
      'cache-control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
