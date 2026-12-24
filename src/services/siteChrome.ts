/**
 * Header, footer and announcement chrome, editable from the admin dashboard.
 *
 * The values live inside the `site_settings.general` JSON blob, so a new field
 * needs no migration: an absent key simply falls back to the defaults below.
 */
import type { Announcement, NavLink, SiteSettings } from '../types';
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
  { label: 'শর্তাবলি', href: '/terms' },
  { label: 'গোপনীয়তা নীতি', href: '/privacy' },
];

export const DEFAULT_HERO_CTA_HREF = '/archives';

export const DEFAULT_ANNOUNCEMENT: Announcement = { enabled: false, text: '', href: '' };

const ANNOUNCEMENT_DISMISS_KEY = 'porishor_announcement_dismissed_v1';

function settings(): SiteSettings {
  return getDb().settings;
}

function cleanLinks(links: NavLink[] | undefined, fallback: NavLink[]): NavLink[] {
  if (!Array.isArray(links)) return fallback;
  return links
    .filter((link) => link && typeof link.label === 'string' && typeof link.href === 'string')
    .map((link) => ({ label: link.label.trim(), href: link.href.trim(), hideOnTablet: Boolean(link.hideOnTablet) }))
    .filter((link) => link.label && link.href);
}

export function getNavLinks(): NavLink[] {
  return cleanLinks(settings().navLinks, DEFAULT_NAV_LINKS);
}

export function getFooterLinks(): NavLink[] {
  return cleanLinks(settings().footerLinks, DEFAULT_FOOTER_LINKS);
}

export function isWorldMenuVisible(): boolean {
  return settings().showWorldMenu !== false;
}

export function isPillarsMenuVisible(): boolean {
  return settings().showPillarsMenu !== false;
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
  const template = siteSettings.footerCopyright?.trim() || '© {year} {site} — সর্বস্বত্ব সংরক্ষিত।';
  return template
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
