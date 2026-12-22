const SITE_ORIGIN = 'https://porishor.vercel.app';

const STATIC_PATHS = [
  '/', '/about', '/contact', '/contribute', '/editorial-policy', '/privacy', '/terms',
  '/world', '/pillars', '/writers', '/collections', '/archives', '/listen',
  '/pillar/education-skills-career',
  '/pillar/news-politics-analysis',
  '/pillar/society-people-governance',
  '/pillar/earth-nature-environment',
  '/pillar/science-tech-digital-tools',
  '/pillar/health-wellness-lifestyle',
  '/pillar/business-economy-personal-finance',
  '/pillar/culture-history-heritage',
  '/pillar/arts-literature-sports-entertainment',
  '/pillar/travel-places-living',
  '/pillar/guides-reviews-comparisons-notes',
  '/pillar/community-events-platform-hub',
];

type PublishedPost = {
  slug?: unknown;
  published_at?: unknown;
  updated_at?: unknown;
};

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function validDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export async function GET(): Promise<Response> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const apiKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  const entries = new Map<string, string | null>();
  for (const path of STATIC_PATHS) entries.set(SITE_ORIGIN + path, null);

  if (supabaseUrl && apiKey) {
    const query = new URLSearchParams({
      select: 'slug,published_at,updated_at',
      status: 'eq.published',
      order: 'published_at.desc',
      limit: '5000',
    });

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
        return new Response('Unable to load published article URLs.', {
          status: 502,
          headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=120' },
        });
      }

      const posts = (await response.json()) as PublishedPost[];
      for (const post of posts) {
        if (typeof post.slug !== 'string' || !post.slug.trim()) continue;
        const slug = post.slug.trim();
        if (slug.includes('/') || slug.includes('..')) continue;
        const lastmod = validDate(post.updated_at) || validDate(post.published_at);
        entries.set(SITE_ORIGIN + '/post/' + encodeURIComponent(slug), lastmod);
      }
    } catch {
      return new Response('Unable to load published article URLs.', {
        status: 502,
        headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=120' },
      });
    }
  }

  const urls = [...entries.entries()]
    .map(([loc, lastmod]) => `  <url><loc>${xmlEscape(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`)
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, s-maxage=300, stale-while-revalidate=600',
      'x-content-type-options': 'nosniff',
    },
  });
}
