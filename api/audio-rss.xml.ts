export async function GET(_req: Request): Promise<Response> {
  const origin = 'https://porishor.vercel.app';
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const apiKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !apiKey) {
    return new Response('Audio RSS is not configured.', { status: 503 });
  }

  const query = new URLSearchParams({
    select:
      'id,slug,title,summary,audio_url,audio_title,audio_description,audio_duration_seconds,audio_file_size_bytes,audio_mime_type,published_at,author_name',
    status: 'eq.published',
    audio_url: 'not.is.null',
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
      return new Response('Unable to load podcast episodes.', { status: 502 });
    }
    posts = (await response.json()) as Array<Record<string, unknown>>;
  } catch {
    return new Response('Unable to load podcast episodes.', { status: 502 });
  }

  const escapeXml = (value: unknown) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const items = posts
    .filter((post) => typeof post.audio_url === 'string' && post.audio_url)
    .map((post) => {
      const link = origin + '/post/' + encodeURIComponent(String(post.slug ?? ''));
      const duration = Math.max(0, Number(post.audio_duration_seconds || 0));
      const length = Math.max(0, Number(post.audio_file_size_bytes || 0));
      const mimeType = escapeXml(post.audio_mime_type || 'audio/mpeg');
      return `<item>
<title>${escapeXml(post.audio_title || post.title)}</title>
<link>${escapeXml(link)}</link>
<guid isPermaLink="false">${escapeXml(post.id)}</guid>
<pubDate>${escapeXml(new Date(String(post.published_at || Date.now())).toUTCString())}</pubDate>
<description>${escapeXml(post.audio_description || post.summary)}</description>
<enclosure url="${escapeXml(post.audio_url)}" length="${length}" type="${mimeType}" />
${duration ? `<itunes:duration>${duration}</itunes:duration>` : ''}
</item>`;
    })
    .join('');

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>পরিসর — অডিও</title>
<link>${origin}/listen</link>
<description>পরিসরের বাংলা অডিও প্রবন্ধ ও পডকাস্ট।</description>
<language>bn-BD</language>
<itunes:author>পরিসর</itunes:author>
<itunes:explicit>false</itunes:explicit>
<atom:link href="${origin}/audio-rss.xml" rel="self" type="application/rss+xml" />
${items}
</channel>
</rss>`;

  return new Response(feed, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'content-disposition': 'attachment; filename="porishor-audio-rss.xml"',
      'cache-control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
