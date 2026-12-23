import { getActivePillars, getPostCountByPillar } from '../services/dataStore';
import { escapeHtml, toBnDigits } from '../utils/format';

/** Shown only when the content store has no pillars yet, so the card never renders empty. */
const FALLBACK_CATEGORIES: { id: string; slug: string; nameBn: string }[] = [
  { id: 'education-skills-career', slug: 'education-skills-career', nameBn: 'শিক্ষা, দক্ষতা ও ক্যারিয়ার' },
  { id: 'news-politics-analysis', slug: 'news-politics-analysis', nameBn: 'সংবাদ, রাজনীতি ও বিশ্লেষণ' },
  { id: 'society-people-governance', slug: 'society-people-governance', nameBn: 'সমাজ, মানুষ ও সুশাসন' },
  { id: 'earth-nature-environment', slug: 'earth-nature-environment', nameBn: 'পৃথিবী, প্রকৃতি ও পরিবেশ' },
  { id: 'science-tech-digital-tools', slug: 'science-tech-digital-tools', nameBn: 'বিজ্ঞান, প্রযুক্তি ও ডিজিটাল টুলস' },
  { id: 'health-wellness-lifestyle', slug: 'health-wellness-lifestyle', nameBn: 'স্বাস্থ্য, সুস্থতা ও জীবনযাপন' },
  { id: 'business-economy-personal-finance', slug: 'business-economy-personal-finance', nameBn: 'ব্যবসা, অর্থনীতি ও ব্যক্তিগত অর্থ' },
  { id: 'culture-history-heritage', slug: 'culture-history-heritage', nameBn: 'সংস্কৃতি, ইতিহাস ও ঐতিহ্য' },
];

/** First grapheme cluster, so Bangla conjuncts and vowel signs stay intact. */
export function getBanglaMonogram(text: string): string {
  const cleaned = (text || 'প').trim();
  if (!cleaned) return 'প';
  try {
    const Segmenter = (
      Intl as unknown as {
        Segmenter?: new (
          lang: string,
          opts: { granularity: 'grapheme' },
        ) => { segment: (input: string) => Iterable<{ segment: string }> };
      }
    ).Segmenter;
    if (Segmenter) {
      const first = Array.from(new Segmenter('bn', { granularity: 'grapheme' }).segment(cleaned))[0];
      if (first?.segment) return first.segment;
    }
  } catch {
    /* older engines fall through to the code-point split */
  }
  return Array.from(cleaned)[0] || 'প';
}

export interface OtherCategoriesOptions {
  /** Category being viewed; it is left out so the card only offers the others. */
  currentPillarId?: string;
  heading?: string;
  /** Caps the number of rows, e.g. for the narrow article rail. */
  limit?: number;
  showPostCounts?: boolean;
}

/**
 * "অন্যান্য বিভাগসমূহ" sidebar card: monogram badge per category, linked to /pillar/[slug].
 * Callers own the <aside> wrapper so each page keeps its own grid and stickiness.
 */
export function renderOtherCategoriesCard(options: OtherCategoriesOptions = {}): string {
  const { currentPillarId, heading = 'অন্যান্য বিভাগসমূহ', limit, showPostCounts = false } = options;

  const pillars = getActivePillars();
  const all = pillars.length > 0 ? pillars : FALLBACK_CATEGORIES;
  const others = all.filter((pillar) => pillar.id !== currentPillarId);
  const shown = typeof limit === 'number' ? others.slice(0, limit) : others;

  return `
    <section class="other-categories-widget" aria-labelledby="other-categories-title">
      <div class="widget-header">
        <h2 id="other-categories-title" class="widget-title">${escapeHtml(heading)}</h2>
        <a href="/pillars" data-link class="widget-all-link">সবগুলো ${toBnDigits(all.length)}</a>
      </div>
      <ul class="category-list">
        ${shown
          .map((pillar) => {
            const count = showPostCounts ? getPostCountByPillar(pillar.id) : 0;
            return `
          <li class="category-item">
            <a href="/pillar/${escapeHtml(pillar.slug)}" data-link aria-label="${escapeHtml(pillar.nameBn)} বিভাগ">
              <span class="monogram-circle" aria-hidden="true">${escapeHtml(getBanglaMonogram(pillar.nameBn))}</span>
              <span class="category-name">${escapeHtml(pillar.nameBn)}</span>
              ${count > 0 ? `<span class="category-count tabular-nums">${toBnDigits(count)}</span>` : ''}
            </a>
          </li>`;
          })
          .join('')}
      </ul>
    </section>
  `;
}
