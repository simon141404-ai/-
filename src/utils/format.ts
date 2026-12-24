import DOMPurify from 'dompurify';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Convert Arabic digits to Bangla digits (০-৯) */
export function toBnDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/**
 * Bangla view label: exact below a thousand, one decimal above it
 * (5400 -> "৫.৪ হাজার পাঠ", 125 -> "১২৫ পাঠ", 0 -> "০ পাঠ").
 */
export function formatViewCount(views: number): string {
  const total = Number.isFinite(views) && views > 0 ? Math.round(views) : 0;
  if (total < 1000) return `${toBnDigits(total)} পাঠ`;
  const unit = total < 100000 ? 'হাজার' : 'লাখ';
  const scaled = total / (total < 100000 ? 1000 : 100000);
  const compact = scaled >= 10 ? Math.round(scaled).toString() : scaled.toFixed(1).replace(/\.0$/, '');
  return `${toBnDigits(compact)} ${unit} পাঠ`;
}

/** Normalize Unicode to NFC so Bangla search matches reliably */
export function normalizeBn(text: string): string {
  return (text || '').normalize('NFC').toLowerCase().trim();
}

/** Format UTC ISO date string in Asia/Dhaka timezone with Bangla locale */
export function formatDhakaDate(isoString: string, includeTime = false): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    const opts: Intl.DateTimeFormatOptions = {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    };
    return new Intl.DateTimeFormat('bn-BD', opts).format(date);
  } catch {
    return isoString;
  }
}

/** ISO instant -> `YYYY-MM-DDTHH:mm` in Asia/Dhaka, the value a datetime-local input expects. */
export function toDhakaInputValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/** `datetime-local` value read as Asia/Dhaka (+06:00) -> UTC ISO instant. */
export function fromDhakaInputValue(value: string): string {
  if (!value) return '';
  const date = new Date(`${value}:00+06:00`);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/** Compact international view-count label (e.g. 211K, 1.2M). */
export function formatCompactCount(value: number): string {
  const safeValue = Number.isFinite(value) ? Math.max(0, value) : 0;
  return new Intl.NumberFormat('en', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(safeValue);
}

/** Article publication date in the English editorial format used by publication metadata. */
export function formatEnglishDhakaDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoString;
  }
}

/** Current YYYY-MM-DD key in Asia/Dhaka timezone */
export function getDhakaDayKey(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parts;
}

/** Safe HTML escaping for text interpolation */
export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Sanitize article body HTML with strict allowlist via DOMPurify */
export function sanitizeArticleHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml || '', {
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'blockquote',
      'ul',
      'ol',
      'li',
      'a',
      'code',
      'pre',
      'hr',
      'mark',
      'sup',
      'span',
      'div',
      'img',
      'figure',
      'figcaption',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
    ],
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel', 'src', 'alt', 'width', 'height', 'loading', 'id', 'class'],
    ALLOW_DATA_ATTR: false,
  });
}

/** Strip HTML tags to get plain text for word count and search indexing */
export function stripHtml(html: string): string {
  const tmp = (html || '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return tmp;
}

/** Estimate reading time (approx. 190 words/minute calibrated for Bangla editorial prose) */
export function calculateReadingStats(html: string): { wordCount: number; readingMinutes: number } {
  const plain = stripHtml(html);
  const words = plain ? plain.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));
  return { wordCount, readingMinutes };
}

/** Generate clean English/transliterated URL slug */
export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `post-${Date.now().toString(36)}`;
}

/** Clean pasted HTML (Word/Google Docs noise) into clean editorial tags */
export function cleanPastedHtml(raw: string): string {
  const stripped = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/class="[^"]*"/gi, '')
    .replace(/style="[^"]*"/gi, '')
    .replace(/<\/?o:p[^>]*>/gi, '')
    .replace(/<\/?span[^>]*>/gi, '')
    .replace(/<\/?font[^>]*>/gi, '');
  return sanitizeArticleHtml(stripped);
}

/** Generate IDs for article h2/h3 headings and return Table of Contents entries */
export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function injectTocIds(safeHtml: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  let idx = 0;
  const html = safeHtml.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi, (match, tag, attrs, inner) => {
    const plainText = stripHtml(inner);
    if (!plainText) return match;
    idx += 1;
    const id = `sec-${idx}`;
    const level: 2 | 3 = tag.toLowerCase() === 'h2' ? 2 : 3;
    toc.push({ id, text: plainText, level });
    const cleanAttrs = attrs.replace(/\s*id="[^"]*"/i, '');
    return `<${tag}${cleanAttrs} id="${id}">${inner}</${tag}>`;
  });
  return { html, toc };
}

/** Convert image File to EXIF-stripped WebP/JPEG data URL via HTMLCanvas */
export function processImageUpload(file: File, maxDimension = 1400, quality = 0.84): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
  sizeBytes: number;
}> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return Promise.reject(new Error('শুধুমাত্র JPEG, PNG অথবা WebP ছবি আপলোড করা যাবে।'));
  }
  if (file.size > 5 * 1024 * 1024) {
    return Promise.reject(new Error('ছবির আকার সর্বোচ্চ ৫ মেগাবাইট হতে পারবে।'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া সম্ভব হয়নি।'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('অবৈধ ছবির ফাইল।'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ব্রাউজার ক্যানভাস তৈরি করতে পারেনি।'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Re-encoding via canvas strips all EXIF/GPS metadata automatically
        const mimeType = 'image/webp';
        let dataUrl = canvas.toDataURL(mimeType, quality);
        let finalMime = mimeType;
        if (!dataUrl.startsWith('data:image/webp')) {
          finalMime = 'image/jpeg';
          dataUrl = canvas.toDataURL(finalMime, quality);
        }
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, width, height, mimeType: finalMime, sizeBytes: approxBytes });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Update SEO document head metadata dynamically on route change */
export function updateDocumentMeta(opts: {
  title: string;
  description: string;
  robots?: string;
  ogType?: string;
  keywords?: string;
  image?: string;
  jsonLd?: Record<string, unknown>;
}): void {
  document.title = opts.title;

  const setMeta = (selector: string, attr: string, content: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      if (selector.includes('property=')) {
        const match = selector.match(/property="([^"]+)"/);
        if (match) el.setAttribute('property', match[1]);
      } else if (selector.includes('name=')) {
        const match = selector.match(/name="([^"]+)"/);
        if (match) el.setAttribute('name', match[1]);
      }
      document.head.appendChild(el);
    }
    el.setAttribute(attr, content);
  };

  setMeta('meta[name="description"]', 'content', opts.description);
  setMeta('meta[property="og:title"]', 'content', opts.title);
  setMeta('meta[name="twitter:title"]', 'content', opts.title);
  setMeta('meta[name="twitter:description"]', 'content', opts.description);
  setMeta('meta[property="og:description"]', 'content', opts.description);
  setMeta('meta[property="og:type"]', 'content', opts.ogType ?? 'website');
  setMeta('meta[name="robots"]', 'content', opts.robots ?? 'index, follow');
  if (opts.keywords) setMeta('meta[name="keywords"]', 'content', opts.keywords);
  if (opts.image) {
    setMeta('meta[property="og:image"]', 'content', opts.image);
    setMeta('meta[name="twitter:image"]', 'content', opts.image);
  }
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;
  setMeta('meta[property="og:url"]', 'content', canonicalUrl);

  if (opts.jsonLd) {
    let script = document.getElementById('structured-data') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'structured-data';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(opts.jsonLd);
  }
}

/** Escape SQL string literals for clean export */
export function escapeSql(val: string): string {
  return `'${String(val ?? '').replace(/'/g, "''")}'`;
}
