export default async function handler(_req: Request): Promise<Response> {
  const origin = 'https://porishor.vercel.app';
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return new Response('Audio RSS is not configured.', { status: 503 });
  const q = new URLSearchParams({ select: 'id,slug,title,summary,audio_url,audio_title,audio_description,audio_duration_seconds,audio_file_size_bytes,audio_mime_type,published_at,author_name', status: 'eq.published', audio_url: 'not.is.null', order: 'published_at.desc' });
  const res = await fetch(url.replace(/\\/$/, '') + '/rest/v1/posts?' + q.toString(), { headers: { apikey: key, Authorization: 'Bearer ' + key } });
  if (!res.ok) return new Response('Unable to load podcast episodes.', { status: 502 });
  const posts = await res.json() as Array<Record<string, any>>;
  const esc = (v: unknown) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&apos;');
  const items = posts.filter(p => p.audio_url).map(p => {
    const link = origin + '/post/' + encodeURIComponent(p.slug);
    const dur = Math.max(0, Number(p.audio_duration_seconds || 0));
    return '<item><title>' + esc(p.audio_title || p.title) + '</title><link>' + esc(link) + '</link><guid isPermaLink=\"false\">' + esc(p.id) + '</guid><pubDate>' + esc(new Date(p.published_at || Date.now()).toUTCString()) + '</pubDate><description>' + esc(p.audio_description || p.summary) + '</description><enclosure url=\"' + esc(p.audio_url) + '\" length=\"' + Math.max(0, Number(p.audio_file_size_bytes || 0)) + '\" type=\"' + esc(p.audio_mime_type || 'audio/mpeg') + '\" />' + (dur ? '<itunes:duration>' + dur + '</itunes:duration>' : '') + '</item>';
  }).join('');
  const feed = '<?xml version=\"1.0\" encoding=\"UTF-8\"?><rss version=\"2.0\" xmlns:itunes=\"http://www.itunes.com/dtds/podcast-1.0.dtd\" xmlns:atom=\"http://www.w3.org/2005/Atom\"><channel><title>পরিসর — অডিও</title><link>' + origin + '/listen</link><description>পরিসরের বাংলা অডিও প্রবন্ধ ও পডকাস্ট।</description><language>bn-BD</language><itunes:author>পরিসর</itunes:author><itunes:explicit>false</itunes:explicit><atom:link href=\"' + origin + '/audio-rss.xml\" rel=\"self\" type=\"application/rss+xml\" />' + items + '</channel></rss>';
  return new Response(feed, { headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}