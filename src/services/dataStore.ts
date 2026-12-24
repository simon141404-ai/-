import type {
  AccentPreset,
  AppDatabase,
  Author,
  ContactMessage,
  MediaItem,
  Pillar,
  PoemItem,
  Post,
  PostStatus,
  SeriesItem,
  SiteSettings,
  ThemeMode,
  Topic,
} from '../types';
import { INITIAL_PILLARS, INITIAL_TOPICS } from '../data/pillarsAndTopics';
import { INITIAL_MEDIA, INITIAL_POSTS, INITIAL_SETTINGS } from '../data/samplePosts';
import {
  calculateReadingStats,
  escapeSql,
  getDhakaDayKey,
  normalizeBn,
  sanitizeArticleHtml,
  slugify,
  stripHtml,
} from '../utils/format';

import { isSupabaseConfigured } from './supabaseClient';
import {
  createRemotePillar,
  createRemoteTopic,
  deleteRemotePillar,
  deleteRemoteTopic,
  deleteRemoteAuthor,
  deleteRemoteMedia,
  deleteRemoteMessage,
  deleteRemotePost,
  loadRemoteDatabase,
  saveRemoteAuthor,
  saveRemoteContactMessage,
  saveRemotePillar,
  saveRemotePost,
  saveRemoteSettings,
  saveRemoteTopic,
  setRemoteMessageRead,
  updateRemoteMediaAlt,
  uploadRemoteMedia,
  saveRemoteNewsletterSubscriber,
} from './remoteStore';

const DB_KEY = 'porishor_db_v1';
const BOOKMARKS_KEY = 'porishor_bookmarks_v1';
const COMPLETED_KEY = 'porishor_completed_v1';
const READING_HISTORY_KEY = 'porishor_reading_history_v1';
const BOOKMARK_FOLDERS_KEY = 'porishor_bookmark_folders_v1';
const VIEWED_SESSION_KEY = 'porishor_viewed_today_v1';
const THEME_KEY = 'porishor_theme_v1';
const ACCENT_KEY = 'porishor_accent_v1';
const FONT_SIZE_KEY = 'porishor_font_size_v1';

const SCHEMA_VERSION = 1;

function createSeedDatabase(): AppDatabase {
  return {
    schemaVersion: SCHEMA_VERSION,
    pillars: INITIAL_PILLARS.map((p) => ({ ...p })),
    topics: INITIAL_TOPICS.map((t) => ({ ...t })),
    posts: INITIAL_POSTS.map((p) => ({ ...p })),
    media: INITIAL_MEDIA.map((m) => ({ ...m })),
    authors: seedAuthorsFromPosts(),
    dailyViews: [],
    messages: [],
    newsletterSubscribers: [],
    settings: { ...INITIAL_SETTINGS },
  };
}

function seedAuthorsFromPosts(): Author[] {
  const names = [...new Set(INITIAL_POSTS.map((post) => post.authorName).filter(Boolean))];
  return names.map((name, index) => ({
    id: `author-seed-${index + 1}`,
    name,
    role: 'writer',
    bio: '',
    photoUrl: '',
    twitter: '',
    facebook: '',
    website: '',
    isActive: true,
    createdAt: new Date().toISOString(),
  }));
}

let memoryDb: AppDatabase | null = null;
const listeners = new Set<() => void>();
const pendingRemoteWrites = new Set<Promise<void>>();
const remoteWriteErrors: unknown[] = [];

function queueRemoteWrite(task: () => Promise<void>): void {
  if (!isSupabaseConfigured()) return;
  let pending: Promise<void>;
  pending = Promise.resolve()
    .then(task)
    .catch((error) => {
      remoteWriteErrors.push(error);
    })
    .finally(() => pendingRemoteWrites.delete(pending));
  pendingRemoteWrites.add(pending);
}

/** Wait for all queued CMS writes and surface any RLS/network/database failure. */
export async function flushRemoteWrites(): Promise<void> {
  await Promise.all([...pendingRemoteWrites]);
  if (remoteWriteErrors.length) {
    const error = remoteWriteErrors.shift();
    const message = error instanceof Error ? error.message : 'ডেটাবেসে সংরক্ষণ করা যায়নি।';
    remoteWriteErrors.length = 0;
    throw new Error(message);
  }
}

/** Load the canonical Supabase data before a route is rendered. */
export async function initializeRemoteData(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const loaded = await loadRemoteDatabase(getDb());
  memoryDb = loaded;
  saveDb();
}


function notify(): void {
  listeners.forEach((fn) => fn());
}

export function subscribeDb(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getDb(): AppDatabase {
  if (memoryDb) return memoryDb;
  try {
    const raw = isSupabaseConfigured() ? null : localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && parsed.schemaVersion === SCHEMA_VERSION && Array.isArray(parsed.pillars)) {
        // Remove the retired default tagline from browsers that already saved the old seed settings.
        if (parsed.settings?.siteTagline === 'বাংলা জ্ঞান ও পাঠের শান্ত পরিসর') {
          parsed.settings.siteTagline = '';
          try {
            localStorage.setItem(DB_KEY, JSON.stringify(parsed));
          } catch {}
        }
        if (!Array.isArray(parsed.authors)) parsed.authors = seedAuthorsFromPosts();
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch {
    // Fallback to clean seed on corrupted storage
  }
  memoryDb = createSeedDatabase();
  saveDb();
  return memoryDb;
}

function saveDb(): void {
  if (!memoryDb) return;
  try {
    if (!isSupabaseConfigured()) localStorage.setItem(DB_KEY, JSON.stringify(memoryDb));
  } catch {
    // Storage quota exceeded warning handled gracefully by caller if needed
  }
  notify();
}

export function resetDemoDatabase(): void {
  if (isSupabaseConfigured()) throw new Error('লাইভ ডেটাবেস রিসেট এখানে নিষ্ক্রিয়।');
  memoryDb = createSeedDatabase();
  saveDb();
  applyAccent(memoryDb.settings.accentPreset);
}

// -----------------------------------------------------------------------------
// Theme, Accent & Reading Font Size Preferences
// -----------------------------------------------------------------------------
export function getTheme(): ThemeMode {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function setTheme(mode: ThemeMode): void {
  document.documentElement.classList.toggle('dark', mode === 'dark');
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {}
}

export function toggleTheme(): ThemeMode {
  const next: ThemeMode = getTheme() === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

export function applyAccent(preset: AccentPreset): void {
  document.documentElement.dataset.accent = preset;
  try {
    localStorage.setItem(ACCENT_KEY, preset);
  } catch {}
}

export function getArticleFontSize(): number {
  try {
    const raw = Number(localStorage.getItem(FONT_SIZE_KEY));
    if (raw >= 15 && raw <= 22) return raw;
  } catch {}
  return 17;
}

export function setArticleFontSize(px: number): number {
  const clamped = Math.max(15, Math.min(22, px));
  document.documentElement.style.setProperty('--article-font-size', `${clamped}px`);
  try {
    localStorage.setItem(FONT_SIZE_KEY, String(clamped));
  } catch {}
  return clamped;
}

// -----------------------------------------------------------------------------
// Reader Bookmarks & Completed Articles (Browser-local at launch)
// -----------------------------------------------------------------------------
export function getBookmarks(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface BookmarkFolder {
  id: string;
  name: string;
  postIds: string[];
}

export interface ReadingHistoryEntry {
  postId: string;
  viewedAt: string;
}

const DEFAULT_BOOKMARK_FOLDERS: BookmarkFolder[] = [
  { id: 'later', name: 'পরে পড়ব', postIds: [] },
  { id: 'favorites', name: 'প্রিয়', postIds: [] },
  { id: 'research', name: 'গবেষণা', postIds: [] },
];

export function getBookmarkFolders(): BookmarkFolder[] {
  try {
    const raw = localStorage.getItem(BOOKMARK_FOLDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BookmarkFolder[];
      if (Array.isArray(parsed)) return parsed.filter((folder) => folder && typeof folder.id === 'string' && typeof folder.name === 'string' && Array.isArray(folder.postIds));
    }
  } catch {}
  const legacy = getBookmarks();
  const initial = DEFAULT_BOOKMARK_FOLDERS.map((folder) => ({ ...folder, postIds: folder.id === 'later' ? legacy : [] }));
  try { localStorage.setItem(BOOKMARK_FOLDERS_KEY, JSON.stringify(initial)); } catch {}
  return initial;
}

export function createBookmarkFolder(name: string): BookmarkFolder | null {
  const cleanName = name.trim().slice(0, 32);
  if (!cleanName) return null;
  const folders = getBookmarkFolders();
  if (folders.some((folder) => folder.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase())) return null;
  const folder = { id: `folder-${Date.now().toString(36)}`, name: cleanName, postIds: [] };
  folders.push(folder);
  try { localStorage.setItem(BOOKMARK_FOLDERS_KEY, JSON.stringify(folders)); } catch {}
  notify();
  return folder;
}

export function assignBookmarkToFolder(postId: string, folderId: string): void {
  const folders = getBookmarkFolders().map((folder) => ({ ...folder, postIds: folder.postIds.filter((id) => id !== postId) }));
  const target = folders.find((folder) => folder.id === folderId);
  if (!target) return;
  target.postIds.push(postId);
  try {
    localStorage.setItem(BOOKMARK_FOLDERS_KEY, JSON.stringify(folders));
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...new Set(folders.flatMap((folder) => folder.postIds))]));
  } catch {}
  notify();
}

export function getReadingHistory(limit = 30): ReadingHistoryEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(READING_HISTORY_KEY) || '[]') as ReadingHistoryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry) => entry && typeof entry.postId === 'string' && typeof entry.viewedAt === 'string').slice(0, limit);
  } catch { return []; }
}

export function clearReadingHistory(): void {
  try { localStorage.setItem(READING_HISTORY_KEY, '[]'); } catch {}
  notify();
}

function recordReadingHistory(postId: string): void {
  const entries = getReadingHistory(100).filter((entry) => entry.postId !== postId);
  entries.unshift({ postId, viewedAt: new Date().toISOString() });
  try { localStorage.setItem(READING_HISTORY_KEY, JSON.stringify(entries.slice(0, 100))); } catch {}
}

export function isBookmarked(postId: string): boolean {
  return getBookmarks().includes(postId);
}

export function toggleBookmark(postId: string): boolean {
  const current = new Set(getBookmarks());
  let saved = false;
  if (current.has(postId)) {
    current.delete(postId);
    saved = false;
  } else {
    current.add(postId);
    saved = true;
  }
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...current]));
    const folders = getBookmarkFolders().map((folder) => ({ ...folder, postIds: saved
      ? (folder.id === 'later' ? [...new Set([...folder.postIds, postId])] : folder.postIds)
      : folder.postIds.filter((id) => id !== postId) }));
    localStorage.setItem(BOOKMARK_FOLDERS_KEY, JSON.stringify(folders));
  } catch {}
  notify();
  return saved;
}

export function clearBookmarks(): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, '[]');
    localStorage.setItem(BOOKMARK_FOLDERS_KEY, JSON.stringify(getBookmarkFolders().map((folder) => ({ ...folder, postIds: [] }))));
  } catch {}
  notify();
}

export function getCompletedPosts(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(COMPLETED_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markPostCompleted(postId: string): void {
  const set = new Set(getCompletedPosts());
  if (set.has(postId)) return;
  set.add(postId);
  try {
    localStorage.setItem(COMPLETED_KEY, JSON.stringify([...set]));
  } catch {}
}

// -----------------------------------------------------------------------------
// Public Queries (Active Pillars/Topics & Published Posts Only)
// -----------------------------------------------------------------------------
export function getActivePillars(): Pillar[] {
  return getDb()
    .pillars.filter((p) => p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getPillarBySlug(slug: string): Pillar | undefined {
  return getDb().pillars.find((p) => p.slug === slug);
}

export function getPillarById(id: string): Pillar | undefined {
  return getDb().pillars.find((p) => p.id === id);
}

export function getTopicBySlug(slug: string): Topic | undefined {
  return getDb().topics.find((t) => t.slug === slug);
}

export function getTopicById(id: string): Topic | undefined {
  return getDb().topics.find((t) => t.id === id);
}

export function normalizeTags(tags: string[] | undefined): string[] {
  if (!tags) return [];
  return [...new Set(tags.map((tag) => tag.normalize('NFC').trim()).filter(Boolean))].slice(0, 8);
}

export function isPostPublic(post: Post): boolean {
  if (post.status === 'published') return true;
  if (post.status !== 'scheduled' || !post.scheduledAt) return false;
  return new Date(post.scheduledAt).getTime() <= Date.now();
}

export function getPublishedPosts(): Post[] {
  return getDb()
    .posts.filter(isPostPublic)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

export function getFeaturedPosts(): Post[] {
  const published = getPublishedPosts();
  const featured = published
    .filter((p) => p.isFeatured)
    .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99));
  return featured.length > 0 ? featured.slice(0, 4) : published.slice(0, 4);
}

export function getPopularPosts(limit = 5): Post[] {
  return getPublishedPosts()
    .sort((a, b) => b.totalViews - a.totalViews)
    .slice(0, limit);
}

export function getPostBySlug(slug: string, includeDrafts = false): Post | undefined {
  return getDb().posts.find((p) => p.slug === slug && (includeDrafts || isPostPublic(p)));
}

export function getPostCountByPillar(pillarId: string): number {
  return getDb().posts.filter((p) => p.status === 'published' && p.pillarId === pillarId).length;
}

export function getPostCountByTopic(topicId: string): number {
  return getDb().posts.filter((p) => p.status === 'published' && p.topicId === topicId).length;
}

export function getTopicsForPillar(pillarId: string, onlyWithPosts = false): Topic[] {
  const topics = getDb().topics.filter((t) => t.pillarId === pillarId && t.isActive);
  if (!onlyWithPosts) return topics;
  return topics.filter((t) => getPostCountByTopic(t.id) > 0);
}

export interface SearchQuery {
  q?: string;
  pillarSlug?: string;
  topicSlug?: string;
  author?: string;
  audioOnly?: boolean;
  minRead?: number;
  maxRead?: number;
  from?: string;
  to?: string;
  sort?: 'latest' | 'popular';
}

export function searchPublishedPosts(query: SearchQuery): Post[] {
  const db = getDb();
  const qNorm = normalizeBn(query.q || '');
  const tokens = qNorm.split(/\s+/).filter(Boolean);

  let results = db.posts.filter((p) => p.status === 'published');

  if (query.pillarSlug) {
    const pillar = db.pillars.find((pl) => pl.slug === query.pillarSlug);
    if (pillar) {
      results = results.filter((p) => p.pillarId === pillar.id);
    } else {
      return [];
    }
  }

  if (query.topicSlug) {
    const topic = db.topics.find((t) => t.slug === query.topicSlug);
    if (topic) {
      results = results.filter((p) => p.topicId === topic.id);
    } else {
      return [];
    }
  }

  if (query.author?.trim()) {
    const author = normalizeBn(query.author.trim());
    results = results.filter((post) => normalizeBn(post.authorName).includes(author));
  }
  if (query.audioOnly) results = results.filter((post) => Boolean(post.audioUrl));
  if (typeof query.minRead === 'number' && Number.isFinite(query.minRead)) results = results.filter((post) => post.readingMinutes >= query.minRead!);
  if (typeof query.maxRead === 'number' && Number.isFinite(query.maxRead)) results = results.filter((post) => post.readingMinutes <= query.maxRead!);
  if (query.from) results = results.filter((post) => post.publishedAt.slice(0, 10) >= query.from!);
  if (query.to) results = results.filter((post) => post.publishedAt.slice(0, 10) <= query.to!);

  if (tokens.length > 0) {
    const pillarMap = new Map(db.pillars.map((p) => [p.id, p]));
    const topicMap = new Map(db.topics.map((t) => [t.id, t]));

    results = results
      .map((post) => {
        const pillar = pillarMap.get(post.pillarId);
        const topic = topicMap.get(post.topicId);
        const haystackTitle = normalizeBn(post.title);
        const haystackSummary = normalizeBn(post.summary);
        const haystackMeta = normalizeBn(
          `${pillar?.nameBn || ''} ${pillar?.nameEn || ''} ${topic?.nameBn || ''} ${topic?.nameEn || ''} ${post.authorName}`,
        );
        const haystackBody = normalizeBn(stripHtml(post.bodyHtml));

        let score = 0;
        let allMatch = true;
        for (const tok of tokens) {
          let matched = false;
          if (haystackTitle.includes(tok)) {
            score += 6;
            matched = true;
          }
          if (haystackSummary.includes(tok)) {
            score += 3;
            matched = true;
          }
          if (haystackMeta.includes(tok)) {
            score += 4;
            matched = true;
          }
          if (haystackBody.includes(tok)) {
            score += 1;
            matched = true;
          }
          if (!matched) allMatch = false;
        }
        return allMatch ? { post, score } : null;
      })
      .filter((x): x is { post: Post; score: number } => x !== null)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return query.sort === 'popular'
          ? b.post.totalViews - a.post.totalViews
          : new Date(b.post.publishedAt).getTime() - new Date(a.post.publishedAt).getTime();
      })
      .map((x) => x.post);
  } else {
    results = results.sort((a, b) =>
      query.sort === 'popular'
        ? b.totalViews - a.totalViews
        : new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    );
  }

  return results;
}

export function getRelatedPosts(post: Post, limit = 3): Post[] {
  const published = getPublishedPosts().filter((p) => p.id !== post.id);
  const sameTopic = published.filter((p) => p.topicId === post.topicId);
  const samePillar = published.filter((p) => p.pillarId === post.pillarId && p.topicId !== post.topicId);
  const others = published.filter((p) => p.pillarId !== post.pillarId);
  return [...sameTopic, ...samePillar, ...others].slice(0, limit);
}

/** Daily aggregated view counter with per-day session dedupe */
export function recordPostView(postId: string): void {
  const day = getDhakaDayKey();
  const dedupeKey = `${day}:${postId}`;
  try {
    const raw = sessionStorage.getItem(VIEWED_SESSION_KEY);
    const viewed: string[] = raw ? JSON.parse(raw) : [];
    if (viewed.includes(dedupeKey)) return;
    viewed.push(dedupeKey);
    sessionStorage.setItem(VIEWED_SESSION_KEY, JSON.stringify(viewed.slice(-100)));
  } catch {}

  const db = getDb();
  const post = db.posts.find((p) => p.id === postId && p.status === 'published');
  if (!post) return;
  recordReadingHistory(postId);
  post.totalViews += 1;

  const daily = db.dailyViews.find((d) => d.postId === postId && d.day === day);
  if (daily) {
    daily.count += 1;
  } else {
    db.dailyViews.push({ postId, day, count: 1 });
  }
  saveDb();
}

// -----------------------------------------------------------------------------
// Contact Form Submission (Public Insert)
// -----------------------------------------------------------------------------
export function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): ContactMessage {
  const db = getDb();
  const msg: ContactMessage = {
    id: isSupabaseConfigured() ? crypto.randomUUID() : `msg-${Date.now().toString(36)}`,
    name: input.name.trim(),
    email: input.email.trim(),
    subject: input.subject.trim() || 'সাধারণ মতামত',
    message: input.message.trim(),
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.messages.unshift(msg);
  saveDb();
  queueRemoteWrite(() => saveRemoteContactMessage(msg));
  return msg;
}

// -----------------------------------------------------------------------------
/** Save newsletter signups in Supabase; browser-local only in development preview. */
export async function subscribeToNewsletter(
  email: string,
  source: 'homepage' | 'footer',
): Promise<{ alreadySubscribed: boolean }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail)) {
    throw new Error('সঠিক ইমেইল ঠিকানা লিখুন।');
  }

  if (isSupabaseConfigured()) {
    try {
      await saveRemoteNewsletterSubscriber(normalizedEmail, source);
      return { alreadySubscribed: false };
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : '';
      if (message.includes('duplicate key') || message.includes('already exists') || message.includes('23505')) {
        return { alreadySubscribed: true };
      }
      throw error;
    }
  }

  const key = 'porishor_newsletter_emails_v1';
  const existing = (() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) as string[] : [];
    } catch {
      return [];
    }
  })();
  if (existing.includes(normalizedEmail)) return { alreadySubscribed: true };
  try {
    localStorage.setItem(key, JSON.stringify([...existing, normalizedEmail]));
  } catch {
    throw new Error('এই ব্রাউজারে সাবস্ক্রিপশন সংরক্ষণ করা যাচ্ছে না।');
  }
  return { alreadySubscribed: false };
}

// Admin Mutations (Always called from authenticated admin workspace)
// -----------------------------------------------------------------------------
export function upsertPost(payload: {
  id?: string;
  title: string;
  slug?: string;
  summary: string;
  bodyHtml: string;
  pillarId: string;
  topicId: string;
  coverImageUrl: string;
  coverAlt: string;
  coverCaption?: string;
  coverCredit?: string;
  coverLayout?: 'full' | 'column';
  audioUrl?: string;
  audioTitle?: string;
  audioDescription?: string;
  audioDurationSeconds?: number;
  audioFileSizeBytes?: number;
  audioMimeType?: string;
  authorName: string;
  status: PostStatus;
  scheduledAt?: string | null;
  tags?: string[];
  isFeatured: boolean;
  featuredOrder: number | null;
}): Post {
  const db = getDb();
  const safeBody = sanitizeArticleHtml(payload.bodyHtml.normalize('NFC'));
  const { wordCount, readingMinutes } = calculateReadingStats(safeBody);
  const now = new Date().toISOString();

  const baseSlug = slugify(payload.slug?.trim() || payload.title);
  let uniqueSlug = baseSlug;
  let counter = 2;
  while (db.posts.some((p) => p.slug === uniqueSlug && p.id !== payload.id)) {
    uniqueSlug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  if (payload.id) {
    const existing = db.posts.find((p) => p.id === payload.id);
    if (existing) {
      existing.title = payload.title.normalize('NFC').trim();
      existing.slug = uniqueSlug;
      existing.summary = payload.summary.normalize('NFC').trim();
      existing.bodyHtml = safeBody;
      existing.pillarId = payload.pillarId;
      existing.topicId = payload.topicId;
      existing.coverImageUrl = payload.coverImageUrl.trim();
      existing.coverAlt = payload.coverAlt.trim();
      existing.coverCaption = payload.coverCaption?.trim() || '';
      existing.coverCredit = payload.coverCredit?.trim() || '';
      existing.coverLayout = payload.coverLayout === 'column' ? 'column' : 'full';
      existing.audioUrl = payload.audioUrl ?? existing.audioUrl ?? '';
      existing.audioTitle = payload.audioTitle ?? existing.audioTitle ?? '';
      existing.audioDescription = payload.audioDescription ?? existing.audioDescription ?? '';
      existing.audioDurationSeconds = payload.audioDurationSeconds ?? existing.audioDurationSeconds ?? 0;
      existing.audioFileSizeBytes = payload.audioFileSizeBytes ?? existing.audioFileSizeBytes ?? 0;
      existing.audioMimeType = payload.audioMimeType ?? existing.audioMimeType ?? '';
      existing.authorName = payload.authorName.trim() || 'সম্পাদনা পর্ষদ';
      existing.tags = normalizeTags(payload.tags ?? existing.tags);
      const wasPublished = existing.status === 'published';
      existing.status = payload.status;
      if (payload.status === 'scheduled' && payload.scheduledAt) {
        existing.scheduledAt = payload.scheduledAt;
        existing.publishedAt = payload.scheduledAt;
      } else {
        existing.scheduledAt = undefined;
        if (!wasPublished && payload.status === 'published') existing.publishedAt = now;
      }
      existing.isFeatured = payload.isFeatured;
      existing.featuredOrder = payload.isFeatured ? (payload.featuredOrder ?? 1) : null;
      existing.wordCount = wordCount;
      existing.readingMinutes = readingMinutes;
      existing.updatedAt = now;
      saveDb();
      queueRemoteWrite(async () => {
        await saveRemotePost(existing, getDb());
        saveDb();
      });
      return existing;
    }
  }

  const created: Post = {
    id: `post-${Date.now().toString(36)}`,
    slug: uniqueSlug,
    title: payload.title.normalize('NFC').trim(),
    summary: payload.summary.normalize('NFC').trim(),
    bodyHtml: safeBody,
    pillarId: payload.pillarId,
    topicId: payload.topicId,
    coverImageUrl: payload.coverImageUrl.trim(),
    coverAlt: payload.coverAlt.trim(),
    coverCaption: payload.coverCaption?.trim() || '',
    coverCredit: payload.coverCredit?.trim() || '',
    coverLayout: payload.coverLayout === 'column' ? 'column' : 'full',
    audioUrl: payload.audioUrl || '',
    audioTitle: payload.audioTitle || '',
    audioDescription: payload.audioDescription || '',
    audioDurationSeconds: payload.audioDurationSeconds || 0,
    audioFileSizeBytes: payload.audioFileSizeBytes || 0,
    audioMimeType: payload.audioMimeType || '',
    authorName: payload.authorName.trim() || 'সম্পাদনা পর্ষদ',
    status: payload.status,
    scheduledAt: payload.status === 'scheduled' ? payload.scheduledAt || now : undefined,
    tags: normalizeTags(payload.tags),
    isFeatured: payload.isFeatured,
    featuredOrder: payload.isFeatured ? (payload.featuredOrder ?? 1) : null,
    wordCount,
    readingMinutes,
    publishedAt: payload.status === 'scheduled' && payload.scheduledAt ? payload.scheduledAt : now,
    updatedAt: now,
    totalViews: 0,
  };
  db.posts.unshift(created);
  saveDb();
  queueRemoteWrite(async () => {
    await saveRemotePost(created, getDb());
    saveDb();
  });
  return created;
}

export function upsertAuthor(payload: {
  id?: string;
  name: string;
  role: Author['role'];
  bio?: string;
  photoUrl?: string;
  twitter?: string;
  facebook?: string;
  website?: string;
  isActive?: boolean;
}): Author {
  const db = getDb();
  const now = new Date().toISOString();
  const name = payload.name.normalize('NFC').trim();
  if (payload.id) {
    const existing = db.authors.find((author) => author.id === payload.id);
    if (existing) {
      existing.name = name;
      existing.role = payload.role;
      existing.bio = (payload.bio || '').trim();
      existing.photoUrl = (payload.photoUrl || '').trim();
      existing.twitter = (payload.twitter || '').trim();
      existing.facebook = (payload.facebook || '').trim();
      existing.website = (payload.website || '').trim();
      existing.isActive = payload.isActive !== false;
      saveDb();
      queueRemoteWrite(() => saveRemoteAuthor(existing));
      return existing;
    }
  }
  const created: Author = {
    id: `author-${Date.now().toString(36)}`,
    name,
    role: payload.role,
    bio: (payload.bio || '').trim(),
    photoUrl: (payload.photoUrl || '').trim(),
    twitter: (payload.twitter || '').trim(),
    facebook: (payload.facebook || '').trim(),
    website: (payload.website || '').trim(),
    isActive: payload.isActive !== false,
    createdAt: now,
  };
  db.authors.push(created);
  saveDb();
  queueRemoteWrite(() => saveRemoteAuthor(created));
  return created;
}

export function deleteAuthor(authorId: string): void {
  const db = getDb();
  db.authors = db.authors.filter((author) => author.id !== authorId);
  saveDb();
  queueRemoteWrite(() => deleteRemoteAuthor(authorId));
}

export function deletePost(postId: string): void {
  const db = getDb();
  db.posts = db.posts.filter((p) => p.id !== postId);
  db.dailyViews = db.dailyViews.filter((d) => d.postId !== postId);
  saveDb();
  queueRemoteWrite(() => deleteRemotePost(postId));
}

/** Ids of posts currently in the trash; kept in settings so no schema change is needed. */
export function getTrashedPostIds(): string[] {
  return getDb().settings.trashedPostIds || [];
}

function writeTrash(ids: string[]): void {
  updateSettings({ trashedPostIds: [...new Set(ids)] });
}

function setPostStatus(postId: string, status: PostStatus): Post | undefined {
  const db = getDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return undefined;
  post.status = status;
  post.scheduledAt = undefined;
  if (status === 'published') post.publishedAt = new Date().toISOString();
  post.updatedAt = new Date().toISOString();
  saveDb();
  queueRemoteWrite(() => saveRemotePost(post, getDb()));
  return post;
}

export function archivePost(postId: string): void {
  setPostStatus(postId, 'archived');
}

export function unarchivePost(postId: string): void {
  const post = setPostStatus(postId, 'draft');
  if (post) writeTrash(getTrashedPostIds().filter((id) => id !== postId));
}

/** Moves a post to the trash: archived for the public, listed in settings for the admin. */
export function trashPost(postId: string): void {
  const post = setPostStatus(postId, 'archived');
  if (!post) return;
  writeTrash([...getTrashedPostIds(), postId]);
}

/** Brings a trashed or archived post back as a draft. */
export function restorePost(postId: string): void {
  const post = setPostStatus(postId, 'draft');
  if (post) writeTrash(getTrashedPostIds().filter((id) => id !== postId));
}

export function saveSeriesList(list: SeriesItem[]): void {
  updateSettings({ seriesList: list });
}

export function savePoems(list: PoemItem[]): void {
  updateSettings({ poems: list });
}

export function togglePostPublish(postId: string): void {
  const db = getDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return;
  post.status = post.status === 'published' ? 'draft' : 'published';
  post.scheduledAt = undefined;
  if (post.status === 'published') post.publishedAt = new Date().toISOString();
  post.updatedAt = new Date().toISOString();
  saveDb();
  queueRemoteWrite(() => saveRemotePost(post, getDb()));
}

export function togglePostFeatured(postId: string): void {
  const db = getDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return;
  post.isFeatured = !post.isFeatured;
  post.featuredOrder = post.isFeatured ? 1 : null;
  post.updatedAt = new Date().toISOString();
  saveDb();
  queueRemoteWrite(() => saveRemotePost(post, getDb()));
}

export function updatePillar(id: string, patch: Partial<Pick<Pillar, 'nameBn' | 'nameEn' | 'description' | 'isActive' | 'sortOrder'>>): void {
  const db = getDb();
  const p = db.pillars.find((x) => x.id === id);
  if (!p) return;
  Object.assign(p, patch);
  saveDb();
  queueRemoteWrite(() => saveRemotePillar(p));
}

export function addPillar(input: { nameBn: string; nameEn: string; description?: string }): Pillar {
  const db = getDb();
  const baseSlug = slugify(input.nameEn || input.nameBn);
  let uniqueSlug = baseSlug;
  let counter = 2;
  while (db.pillars.some((pillar) => pillar.slug === uniqueSlug)) {
    uniqueSlug = `${baseSlug}-${counter}`;
    counter += 1;
  }
  const pillar: Pillar = {
    id: crypto.randomUUID(),
    slug: uniqueSlug,
    nameEn: input.nameEn.trim(),
    nameBn: input.nameBn.normalize('NFC').trim(),
    description: (input.description || '').trim(),
    sortOrder: db.pillars.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 1,
    isActive: true,
    tone: 'neutral',
  };
  db.pillars.push(pillar);
  saveDb();
  queueRemoteWrite(() => createRemotePillar(pillar));
  return pillar;
}

/** Deletes a pillar only when nothing depends on it, so posts never lose their category. */
export function deletePillar(pillarId: string): { ok: boolean; reason?: string } {
  const db = getDb();
  const posts = db.posts.filter((post) => post.pillarId === pillarId);
  if (posts.length) return { ok: false, reason: `এই বিভাগে ${posts.length}টি প্রবন্ধ আছে।` };
  const topics = db.topics.filter((topic) => topic.pillarId === pillarId);
  db.pillars = db.pillars.filter((pillar) => pillar.id !== pillarId);
  db.topics = db.topics.filter((topic) => topic.pillarId !== pillarId);
  saveDb();
  for (const topic of topics) queueRemoteWrite(() => deleteRemoteTopic(topic.id));
  queueRemoteWrite(() => deleteRemotePillar(pillarId));
  return { ok: true };
}

export function deleteTopic(topicId: string): { ok: boolean; reason?: string } {
  const db = getDb();
  const posts = db.posts.filter((post) => post.topicId === topicId);
  if (posts.length) return { ok: false, reason: `এই বিষয়ে ${posts.length}টি প্রবন্ধ আছে।` };
  db.topics = db.topics.filter((topic) => topic.id !== topicId);
  saveDb();
  queueRemoteWrite(() => deleteRemoteTopic(topicId));
  return { ok: true };
}

export function addTopic(input: {
  pillarId: string;
  nameBn: string;
  nameEn: string;
  description: string;
}): Topic {
  const db = getDb();
  const baseSlug = slugify(input.nameEn || input.nameBn);
  let uniqueSlug = baseSlug;
  let i = 2;
  while (db.topics.some((t) => t.slug === uniqueSlug)) {
    uniqueSlug = `${baseSlug}-${i}`;
    i += 1;
  }
  const topic: Topic = {
    id: `topic-${Date.now().toString(36)}`,
    pillarId: input.pillarId,
    slug: uniqueSlug,
    nameBn: input.nameBn.normalize('NFC').trim(),
    nameEn: input.nameEn.trim(),
    description: input.description.trim(),
    isActive: true,
  };
  db.topics.push(topic);
  saveDb();
  queueRemoteWrite(async () => {
    await createRemoteTopic(topic);
    saveDb();
  });
  return topic;
}

export function updateTopic(id: string, patch: Partial<Pick<Topic, 'nameBn' | 'nameEn' | 'description' | 'isActive' | 'pillarId'>>): void {
  const db = getDb();
  const t = db.topics.find((x) => x.id === id);
  if (!t) return;
  Object.assign(t, patch);
  saveDb();
  queueRemoteWrite(() => saveRemoteTopic(t));
}

export function addMediaItem(item: Omit<MediaItem, 'id' | 'createdAt'>): MediaItem {
  const db = getDb();
  const created: MediaItem = {
    ...item,
    id: `media-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
  };
  db.media.unshift(created);
  saveDb();
  queueRemoteWrite(async () => {
    await uploadRemoteMedia(created);
    saveDb();
  });
  return created;
}

export function updateMediaAlt(id: string, altText: string): void {
  const db = getDb();
  const m = db.media.find((x) => x.id === id);
  if (!m) return;
  m.altText = altText.trim();
  saveDb();
  queueRemoteWrite(() => updateRemoteMediaAlt(id, m.altText));
}

export function deleteMediaItem(id: string): void {
  const db = getDb();
  const item = db.media.find((x) => x.id === id);
  db.media = db.media.filter((x) => x.id !== id);
  saveDb();
  if (item) queueRemoteWrite(() => deleteRemoteMedia(item, getDb().posts));
}

export function markMessageRead(id: string, isRead = true): void {
  const db = getDb();
  const m = db.messages.find((x) => x.id === id);
  if (!m) return;
  m.isRead = isRead;
  saveDb();
  queueRemoteWrite(() => setRemoteMessageRead(id, isRead));
}

export function deleteMessage(id: string): void {
  const db = getDb();
  db.messages = db.messages.filter((x) => x.id !== id);
  saveDb();
  queueRemoteWrite(() => deleteRemoteMessage(id));
}

export function updateSettings(patch: Partial<SiteSettings>): void {
  const db = getDb();
  db.settings = { ...db.settings, ...patch };
  if (patch.accentPreset) applyAccent(patch.accentPreset);
  saveDb();
  queueRemoteWrite(() => saveRemoteSettings(db.settings));
}

export function exportDatabaseJson(): string {
  return JSON.stringify(getDb(), null, 2);
}

export function exportTaxonomySqlSeed(): string {
  const db = getDb();
  const lines: string[] = [
    '-- Porishor (পরিসর) Exported Seed SQL for PostgreSQL / Supabase',
    `-- Generated: ${new Date().toISOString()}`,
    `-- Pillars: ${db.pillars.length} | Topics: ${db.topics.length}`,
    '',
    'begin;',
    '',
    '-- Pillars',
  ];

  for (const p of db.pillars.sort((a, b) => a.sortOrder - b.sortOrder)) {
    lines.push(
      `insert into public.pillars (slug, name_en, name_bn, description, sort_order, is_active) values (${escapeSql(p.slug)}, ${escapeSql(p.nameEn)}, ${escapeSql(p.nameBn)}, ${escapeSql(p.description)}, ${p.sortOrder}, ${p.isActive}) on conflict (slug) do update set name_en = excluded.name_en, name_bn = excluded.name_bn, description = excluded.description, sort_order = excluded.sort_order, is_active = excluded.is_active;`,
    );
  }

  lines.push('', '-- Topics');
  const pillarMap = new Map(db.pillars.map((p) => [p.id, p]));
  for (const t of db.topics) {
    const pillar = pillarMap.get(t.pillarId);
    if (!pillar) continue;
    lines.push(
      `insert into public.topics (pillar_id, slug, name_en, name_bn, description, is_active) values ((select id from public.pillars where slug = ${escapeSql(pillar.slug)}), ${escapeSql(t.slug)}, ${escapeSql(t.nameEn)}, ${escapeSql(t.nameBn)}, ${escapeSql(t.description)}, ${t.isActive}) on conflict (slug) do update set pillar_id = excluded.pillar_id, name_en = excluded.name_en, name_bn = excluded.name_bn, description = excluded.description, is_active = excluded.is_active;`,
    );
  }

  lines.push('', 'commit;', '');
  return lines.join('\n');
}
