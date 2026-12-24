export type AccentPreset = 'lapis' | 'forest' | 'bronze';
export type ThemeMode = 'light' | 'dark';
export type PostStatus = 'draft' | 'pending' | 'scheduled' | 'published';

export interface Pillar {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  tone: string; // Subtle neutral tint for typographic editorial plates
}

export interface Topic {
  id: string;
  pillarId: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  description: string;
  isActive: boolean;
}

export interface MediaItem {
  id: string;
  dataUrl: string; // Public Storage URL or local preview data URL
  storagePath?: string;
  altText: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: string;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  summary: string;
  bodyHtml: string;
  pillarId: string;
  topicId: string;
  coverImageUrl: string;
  coverAlt: string;
  coverCaption?: string;
  coverCredit?: string;
  /** 'full' spans the editorial plate; 'column' sits inside the reading column. */
  coverLayout?: 'full' | 'column';
  audioUrl?: string;
  audioTitle?: string;
  audioDescription?: string;
  audioDurationSeconds?: number;
  audioFileSizeBytes?: number;
  audioMimeType?: string;
  authorName: string;
  status: PostStatus;
  /** ISO UTC instant a `scheduled` post becomes public. */
  scheduledAt?: string;
  tags?: string[];
  isFeatured: boolean;
  featuredOrder: number | null;
  wordCount: number;
  readingMinutes: number;
  publishedAt: string; // ISO UTC
  updatedAt: string; // ISO UTC
  totalViews: number;
}

export interface DailyViewRecord {
  postId: string;
  day: string; // YYYY-MM-DD in Asia/Dhaka
  count: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NavLink {
  label: string;
  href: string;
  /** Optional: keep the link out of the tablet-width header. */
  hideOnTablet?: boolean;
}

export interface Announcement {
  enabled: boolean;
  text: string;
  href: string;
}

export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroCtaText: string;
  contactEmail: string;
  footerNote: string;
  editorialDisclaimer: string;
  accentPreset: AccentPreset;
  showEmptyTopicsInNav: boolean;
  /** CMS-managed chrome. `undefined` means "use the built-in defaults". */
  navLinks?: NavLink[];
  footerLinks?: NavLink[];
  footerCopyright?: string;
  heroCtaHref?: string;
  showWorldMenu?: boolean;
  showPillarsMenu?: boolean;
  announcement?: Announcement;
}

export interface AdminSession {
  email: string;
  displayName: string;
  role: 'owner' | 'editor';
  token: string;
  expiresAt: number;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: 'homepage' | 'footer';
  isActive: boolean;
  subscribedAt: string;
}

export type AuthorRole = 'admin' | 'editor' | 'writer';

export interface Author {
  id: string;
  name: string;
  role: AuthorRole;
  bio: string;
  photoUrl: string;
  twitter: string;
  facebook: string;
  website: string;
  isActive: boolean;
  createdAt: string;
}

export interface AppDatabase {
  schemaVersion: number;
  pillars: Pillar[];
  topics: Topic[];
  posts: Post[];
  media: MediaItem[];
  authors: Author[];
  dailyViews: DailyViewRecord[];
  messages: ContactMessage[];
  newsletterSubscribers: NewsletterSubscriber[];
  settings: SiteSettings;
}

export interface AdminCredentialRecord {
  email: string;
  displayName: string;
  role: 'owner' | 'editor';
  salt: string;
  passwordHash: string;
}
