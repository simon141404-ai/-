import { getDb, getPublishedPosts } from '../services/dataStore';

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Generate a valid RSS 2.0 XML feed containing all published articles */
export function buildRssFeedXml(): string {
  const { settings } = getDb();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://porishor.example';
  const posts = getPublishedPosts();
  const buildDate = new Date().toUTCString();

  const itemsXml = posts
    .map((p) => {
      const link = `${origin}/post/${encodeURIComponent(p.slug)}`;
      const pubDate = new Date(p.publishedAt).toUTCString();
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(p.summary)}</description>
      <author>${escapeXml(p.authorName)}</author>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(settings.siteName)} — ${escapeXml(settings.siteTagline)}</title>
    <link>${escapeXml(origin)}</link>
    <description>${escapeXml(settings.heroSubtitle)}</description>
    <language>bn</language>
    <lastBuildDate>${escapeXml(buildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;
}

/** Trigger browser download of valid RSS 2.0 XML feed */
export function downloadRssFeed(): void {
  const xml = buildRssFeedXml();
  const blob = new Blob([xml], { type: 'application/rss+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'porishor-rss.xml';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
