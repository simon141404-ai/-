/**
 * Header, footer and announcement chrome, editable from the admin dashboard.
 *
 * The values live inside the `site_settings.general` JSON blob, so a new field
 * needs no migration: an absent key simply falls back to the defaults below.
 */
import type {
  Announcement,
  CustomPage,
  FooterColumn,
  HomeSectionConfig,
  HomeSectionId,
  NavLink,
  SiteSettings,
  SocialLink,
  SocialPlatform,
} from '../types';
import { getDb } from './dataStore';
import { toBnDigits } from '../utils/format';

export const DEFAULT_NAV_LINKS: NavLink[] = [
  { label: 'মূলপাতা', href: '/' },
  { label: 'শুনুন', href: '/listen' },
  { label: 'আর্কাইভ', href: '/archives', hideOnTablet: true },
  { label: 'লেখক', href: '/writers', hideOnTablet: true },
  { label: 'পাঠ-তালিকা', href: '/collections', hideOnTablet: true },
  { label: 'সংরক্ষিত', href: '/saved' },
  { label: 'যোগাযোগ', href: '/contact' },
];

export const DEFAULT_FOOTER_LINKS: NavLink[] = [
  { label: 'যোগাযোগ', href: '/contact' },
  { label: 'শর্তাবলী', href: '/terms' },
  { label: 'গোপনীয়তা নীতি', href: '/privacy' },
];

export const DEFAULT_HERO_CTA_HREF = '/archives';

export const DEFAULT_ANNOUNCEMENT: Announcement = { enabled: false, text: '', href: '' };

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { id: 'hero', visible: true, title: '', subtitle: '' },
  { id: 'latest', visible: true, title: 'সর্বশেষ লেখা', subtitle: '' },
  { id: 'world', visible: true, title: 'বিশ্ব ও বাংলাদেশ পরিচিতি', subtitle: '' },
  { id: 'pillars', visible: true, title: 'জ্ঞানস্তম্ভসমূহ', subtitle: '' },
  {
    id: 'feed',
    visible: true,
    title: 'সর্বশেষ প্রবন্ধসমূহ',
    subtitle: 'স্তম্ভ, বিষয় বা কীওয়ার্ড দিয়ে মুহূর্তেই খুঁজে নিন আপনার প্রয়োজনীয় লেখা।',
  },
  {
    id: 'collections',
    visible: true,
    title: 'পাঠ-তালিকাসমূহ',
    subtitle:
      'একই বিষয়ের প্রবন্ধগুলো ধারাবাহিকভাবে পড়ার জন্য নির্বাচিত তালিকা—একটি শেষ করেই পরের পর্বটি সহজেই খুঁজে নিন।',
  },
  {
    id: 'writers',
    visible: true,
    title: 'লেখক ও অবদানকারী',
    subtitle: 'লেখকভিত্তিক সব প্রকাশিত লেখা এক জায়গায় খুঁজে নিন।',
  },
  {
    id: 'index',
    visible: true,
    title: 'স্তম্ভভিত্তিক সূচি',
    subtitle: '১২টি মূল জ্ঞানস্তম্ভ—প্রতিটিতে প্রকাশিত লেখার সংখ্যা ও সর্বশেষ প্রবন্ধ এক নজরে।',
  },
];

export const SECTION_LABELS: Record<HomeSectionId, string> = {
  hero: 'হিরো ও নির্বাচিত লেখা',
  latest: 'সর্বশেষ লেখা স্ট্রিপ',
  world: 'বিশ্ব ও বাংলাদেশ স্ট্রিপ',
  pillars: 'জ্ঞানস্তম্ভ স্ট্রিপ',
  feed: 'সর্বশেষ প্রবন্ধ ও ফিল্টার',
  collections: 'পাঠ-তালিকা',
  writers: 'লেখক তালিকা',
  index: 'স্তম্ভভিত্তিক সূচি',
};

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  facebook: 'Facebook',
  youtube: 'YouTube',
  x: 'X (Twitter)',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  email: 'ইমেইল',
  rss: 'RSS',
  website: 'ওয়েবসাইট',
};

const ANNOUNCEMENT_DISMISS_KEY = 'porishor_announcement_dismissed_v1';

function settings(): SiteSettings {
  return getDb().settings;
}

function cleanLink(link: NavLink): NavLink | null {
  if (!link || typeof link.label !== 'string' || typeof link.href !== 'string') return null;
  const label = link.label.trim();
  const href = link.href.trim();
  if (!label || !href) return null;
  const clean: NavLink = { label, href };
  if (link.hideOnTablet) clean.hideOnTablet = true;
  if (link.openInNewTab) clean.openInNewTab = true;
  const children = Array.isArray(link.children)
    ? link.children.map(cleanLink).filter((child): child is NavLink => Boolean(child))
    : [];
  if (children.length > 0) clean.children = children;
  return clean;
}

function cleanLinks(links: NavLink[] | undefined, fallback: NavLink[]): NavLink[] {
  if (!Array.isArray(links)) return fallback;
  return links.map(cleanLink).filter((link): link is NavLink => Boolean(link));
}

export function getNavLinks(): NavLink[] {
  return cleanLinks(settings().navLinks, DEFAULT_NAV_LINKS);
}

export function getFooterLinks(): NavLink[] {
  const links = cleanLinks(settings().footerLinks, DEFAULT_FOOTER_LINKS);
  // A saved empty list (or one that cleaned down to nothing) must not leave the
  // footer without its legal links, so fall back instead of rendering nothing.
  return links.length > 0 ? links : DEFAULT_FOOTER_LINKS;
}

export function isWorldMenuVisible(): boolean {
  return settings().showWorldMenu !== false;
}

export function isPillarsMenuVisible(): boolean {
  return settings().showPillarsMenu !== false;
}

// ---------------------------------------------------------------- header chrome

export interface HeaderChrome {
  logoUrl: string;
  logoAlt: string;
  showSearch: boolean;
  showThemeToggle: boolean;
  showAuthButton: boolean;
}

export function getHeaderChrome(): HeaderChrome {
  const site = settings();
  return {
    logoUrl: (site.logoUrl || '').trim(),
    logoAlt: (site.logoAlt || '').trim() || site.siteName || 'পরিসর',
    showSearch: site.showHeaderSearch !== false,
    showThemeToggle: site.showHeaderThemeToggle !== false,
    showAuthButton: site.showHeaderAuthButton !== false,
  };
}

// ------------------------------------------------------------------ hero chrome

export interface HeroChrome {
  headline: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  ctaVisible: boolean;
  secondaryCtaText: string;
  secondaryCtaHref: string;
  backgroundMode: 'none' | 'image' | 'gradient' | 'solid';
  imageUrl: string;
  imageAlt: string;
  gradientFrom: string;
  gradientTo: string;
  solidColor: string;
}

export function getHeroChrome(): HeroChrome {
  const site = settings();
  const mode = site.heroBackgroundMode;
  return {
    headline: site.heroHeadline || '',
    subtitle: site.heroSubtitle || '',
    ctaText: site.heroCtaText || '',
    ctaHref: getHeroCtaHref(),
    ctaVisible: site.heroCtaVisible !== false && Boolean(site.heroCtaText),
    secondaryCtaText: site.heroSecondaryCtaText || '',
    secondaryCtaHref: site.heroSecondaryCtaHref || '',
    backgroundMode: mode === 'image' || mode === 'gradient' || mode === 'solid' ? mode : 'none',
    imageUrl: site.heroImageUrl || '',
    imageAlt: site.heroImageAlt || '',
    gradientFrom: site.heroGradientFrom || '#1B5E43',
    gradientTo: site.heroGradientTo || '#0f2f24',
    solidColor: site.heroSolidColor || '#1B5E43',
  };
}

/** Inline style + readable text colour for the hero banner. */
export function getHeroBanner(): { style: string; onDark: boolean; hasBackground: boolean } {
  const hero = getHeroChrome();
  if (hero.backgroundMode === 'image' && hero.imageUrl) {
    return {
      style: `background-image:linear-gradient(rgba(9,24,19,.55),rgba(9,24,19,.72)),url('${hero.imageUrl.replace(/'/g, "%27")}');background-size:cover;background-position:center;`,
      onDark: true,
      hasBackground: true,
    };
  }
  if (hero.backgroundMode === 'gradient') {
    return {
      style: `background-image:linear-gradient(135deg,${hero.gradientFrom},${hero.gradientTo});`,
      onDark: true,
      hasBackground: true,
    };
  }
  if (hero.backgroundMode === 'solid') {
    return { style: `background-color:${hero.solidColor};`, onDark: true, hasBackground: true };
  }
  return { style: '', onDark: false, hasBackground: false };
}

// ---------------------------------------------------------------- home sections

export function getHomeSections(): HomeSectionConfig[] {
  const stored = settings().homeSections;
  if (!Array.isArray(stored) || stored.length === 0) return DEFAULT_HOME_SECTIONS.map((s) => ({ ...s }));
  const byId = new Map<HomeSectionId, HomeSectionConfig>();
  for (const item of stored) {
    if (!item || typeof item.id !== 'string') continue;
    const fallback = DEFAULT_HOME_SECTIONS.find((s) => s.id === item.id);
    if (!fallback) continue;
    byId.set(item.id, {
      id: item.id,
      visible: item.visible !== false,
      title: typeof item.title === 'string' && item.title.trim() ? item.title : fallback.title,
      subtitle: typeof item.subtitle === 'string' ? item.subtitle : fallback.subtitle,
    });
  }
  const ordered = stored
    .map((item) => byId.get(item?.id as HomeSectionId))
    .filter((item): item is HomeSectionConfig => Boolean(item));
  for (const fallback of DEFAULT_HOME_SECTIONS) {
    if (!ordered.some((item) => item.id === fallback.id)) ordered.push({ ...fallback });
  }
  return ordered;
}

export function getHomeSection(id: HomeSectionId): HomeSectionConfig {
  return getHomeSections().find((s) => s.id === id) ?? DEFAULT_HOME_SECTIONS.find((s) => s.id === id)!;
}

/** `order:<n>` + `hidden` attributes for a homepage section. */
export function sectionAttrs(id: HomeSectionId): { style: string; hiddenClass: string } {
  const sections = getHomeSections();
  const index = sections.findIndex((s) => s.id === id);
  const visible = sections[index]?.visible !== false;
  return { style: `order:${index < 0 ? 0 : index}`, hiddenClass: visible ? '' : 'hidden' };
}

export function sectionTitle(id: HomeSectionId): string {
  return getHomeSection(id).title;
}

export function sectionSubtitle(id: HomeSectionId): string {
  return getHomeSection(id).subtitle;
}

// ---------------------------------------------------------------- footer chrome

export interface FooterChrome {
  logoUrl: string;
  phone: string;
  address: string;
  columns: FooterColumn[];
  social: SocialLink[];
  hasCustomSocial: boolean;
}

export function getFooterChrome(): FooterChrome {
  const site = settings();
  const columns = Array.isArray(site.footerColumns)
    ? site.footerColumns
        .filter((col) => col && typeof col.title === 'string')
        .map((col) => ({
          id: col.id || `col-${col.title}`,
          title: col.title.trim(),
          links: cleanLinks(col.links, []),
        }))
        .filter((col) => col.title || col.links.length > 0)
    : [];
  const social = Array.isArray(site.socialLinks)
    ? site.socialLinks
        .filter((item) => item && typeof item.url === 'string')
        .map((item) => ({
          id: item.id || `social-${item.platform}`,
          platform: item.platform,
          url: item.url.trim(),
          enabled: item.enabled !== false,
        }))
        .filter((item) => item.enabled && item.url)
    : [];
  return {
    logoUrl: (site.footerLogoUrl || '').trim(),
    phone: (site.footerPhone || '').trim(),
    address: (site.footerAddress || '').trim(),
    columns,
    social,
    hasCustomSocial: Array.isArray(site.socialLinks),
  };
}

export function getHeroCtaHref(): string {
  return settings().heroCtaHref?.trim() || DEFAULT_HERO_CTA_HREF;
}

export function getAnnouncement(): Announcement {
  return { ...DEFAULT_ANNOUNCEMENT, ...(settings().announcement || {}) };
}

/** Footer copyright line; `{year}` and `{site}` are substituted. */
export function getFooterCopyright(): string {
  const { settings: siteSettings } = getDb();
  const stored = siteSettings.footerCopyright?.trim() || '';
  // Settings saved before the footer was trimmed still carry the old
  // "— সর্বস্বত্ব সংরক্ষিত।" tail, so drop it rather than show it twice.
  const template = (stored || '© {year} {site}').replace(/\s*[—–-]\s*সর্বস্বত্ব\s*সংরক্ষিত।?\s*$/u, '').trim();
  return (template || '© {year} {site}')
    .replace(/\{year\}/g, toBnDigits(new Date().getFullYear()))
    .replace(/\{site\}/g, siteSettings.siteName || 'পরিসর');
}

export function isAnnouncementDismissed(): boolean {
  try {
    return sessionStorage.getItem(ANNOUNCEMENT_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissAnnouncement(): void {
  try {
    sessionStorage.setItem(ANNOUNCEMENT_DISMISS_KEY, '1');
  } catch {}
}

// ---------------------------------------------------------------- custom pages

export function getCustomPages(): CustomPage[] {
  const stored = settings().customPages;
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((page) => page && typeof page.slug === 'string' && typeof page.title === 'string')
    .map((page) => ({
      id: page.id || `page-${page.slug}`,
      slug: page.slug.trim(),
      title: page.title.trim(),
      subtitle: (page.subtitle || '').trim(),
      bodyHtml: page.bodyHtml || '',
      isPublished: page.isPublished !== false,
      updatedAt: page.updatedAt || '',
    }))
    .filter((page) => page.slug && page.title);
}

export function getCustomPageBySlug(slug: string): CustomPage | undefined {
  const wanted = (slug || '').trim().toLowerCase();
  return getCustomPages().find((page) => page.slug.toLowerCase() === wanted);
}

export function getSeoConfig(): { keywords: string; ogImage: string } {
  const site = settings();
  return { keywords: (site.seoKeywords || '').trim(), ogImage: (site.ogImageUrl || '').trim() };
}
