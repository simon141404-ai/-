import type { AppDatabase, Author, ContactMessage, MediaItem, NewsletterSubscriber, Pillar, Post, SiteSettings, Topic } from '../types';
import { INITIAL_PILLARS } from '../data/pillarsAndTopics';
import {
  getSupabaseConfig,
  getValidSupabaseSession,
  isSupabaseConfigured,
  supabaseRequest,
} from './supabaseClient';
import { calculateReadingStats } from '../utils/format';

type Row = Record<string, any>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uuid = (): string => crypto.randomUUID();
const isUuid = (value: string): boolean => UUID_RE.test(value);

async function adminSession() {
  const session = await getValidSupabaseSession();
  if (!session?.access_token || !session.admin_profile) {
    throw new Error('অ্যাডমিন সেশন পাওয়া যায়নি। আবার লগইন করে চেষ্টা করুন।');
  }
  return session;
}

function encodeFilter(value: string): string {
  return encodeURIComponent(value);
}

function rowUrl(table: string, query: string): string {
  return query ? `/rest/v1/${table}?${query}` : `/rest/v1/${table}`;
}

async function fetchRows<T extends Row>(table: string, query: string, token?: string): Promise<T[]> {
  return supabaseRequest<T[]>(rowUrl(table, query), { method: 'GET' }, token);
}

const POST_COLUMNS = 'id,slug,title,summary,body_html,pillar_id,topic_id,cover_image_id,cover_alt,cover_caption,audio_url,audio_title,audio_description,audio_duration_seconds,audio_file_size_bytes,audio_mime_type,author_name,status,is_featured,featured_order,word_count,reading_minutes,published_at,updated_at,created_at';

/**
 * posts.views arrives with the post_views_total migration; until it is applied a
 * select naming the column fails outright, so fall back to the plain column set
 * and let the daily post_views aggregate stand in for the total.
 */
let viewsColumnMissing = false;

async function fetchPostRows(token?: string): Promise<Row[]> {
  const order = '&order=published_at.desc.nullslast';
  // views and scheduled_at each arrive with their own migration; drop whichever
  // column the database does not have yet instead of failing the whole load.
  const columnSets = [
    viewsColumnMissing ? null : `${POST_COLUMNS},scheduled_at,views`,
    viewsColumnMissing ? null : `${POST_COLUMNS},views`,
    `${POST_COLUMNS},scheduled_at`,
    POST_COLUMNS,
  ].filter((columns): columns is string => Boolean(columns));

  const attempts = columnSets.slice(0, -1);
  for (const columns of attempts) {
    try {
      const rows = await fetchRows('posts', `select=${columns}${order}`, token);
      viewsColumnMissing = !columns.includes(',views');
      return rows;
    } catch {
      if (columns.includes(',views')) viewsColumnMissing = true;
    }
  }
  // The plain column set must succeed; if it does not, the caller keeps its cached data.
  return fetchRows('posts', `select=${columnSets[columnSets.length - 1]}${order}`, token);
}

function mapPillar(row: Row, current: AppDatabase): Pillar {
  const known = current.pillars.find((p) => p.slug === row.slug)
    || INITIAL_PILLARS.find((p) => p.slug === row.slug);
  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.name_en,
    nameBn: row.name_bn,
    description: row.description || '',
    sortOrder: Number(row.sort_order || 0),
    isActive: Boolean(row.is_active),
    tone: known?.tone || 'neutral',
  };
}

function mapTopic(row: Row): Topic {
  return {
    id: row.id,
    pillarId: row.pillar_id,
    slug: row.slug,
    nameEn: row.name_en,
    nameBn: row.name_bn,
    description: row.description || '',
    isActive: Boolean(row.is_active),
  };
}

function mapMedia(row: Row): MediaItem {
  return {
    id: row.id,
    dataUrl: row.public_url,
    storagePath: row.storage_path,
    altText: row.alt_text,
    mimeType: row.mime_type,
    width: Number(row.width || 0),
    height: Number(row.height || 0),
    sizeBytes: Number(row.file_size_bytes || 0),
    createdAt: row.created_at,
  };
}

function mapPost(row: Row, mediaById: Map<string, MediaItem>, viewsByPost: Map<string, number>): Post {
  const cover = row.cover_image_id ? mediaById.get(row.cover_image_id) : undefined;
  const stats = calculateReadingStats(row.body_html || '');
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary || '',
    bodyHtml: row.body_html || '',
    pillarId: row.pillar_id,
    topicId: row.topic_id,
    coverImageUrl: cover?.dataUrl || '',
    coverAlt: row.cover_alt || cover?.altText || '',
    coverCaption: row.cover_caption || '',
    coverCredit: row.cover_credit || '',
    coverLayout: row.cover_layout === 'column' ? 'column' : 'full',
    audioUrl: row.audio_url || '',
    audioTitle: row.audio_title || '',
    audioDescription: row.audio_description || '',
    audioDurationSeconds: Number(row.audio_duration_seconds || 0),
    audioFileSizeBytes: Number(row.audio_file_size_bytes || 0),
    audioMimeType: row.audio_mime_type || '',
    authorName: row.author_name || 'সম্পাদনা পর্ষদ',
    status: mapPostStatus(row.status),
    scheduledAt: row.scheduled_at || undefined,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : undefined,
    isFeatured: Boolean(row.is_featured),
    featuredOrder: row.featured_order === null ? null : Number(row.featured_order),
    wordCount: stats.wordCount || Number(row.word_count || 0),
    readingMinutes: stats.readingMinutes || Math.max(1, Number(row.reading_minutes || 1)),
    publishedAt: row.published_at || row.created_at,
    updatedAt: row.updated_at || row.created_at,
    totalViews: Math.max(Number(row.views || 0), viewsByPost.get(row.id) || 0),
  };
}

function mapPostStatus(value: unknown): Post['status'] {
  return value === 'published' || value === 'scheduled' || value === 'pending' ? value : 'draft';
}

function mapNewsletterSubscriber(row: Row): NewsletterSubscriber {
  return {
    id: row.id,
    email: row.email,
    source: row.source === 'footer' ? 'footer' : 'homepage',
    isActive: Boolean(row.is_active),
    subscribedAt: row.subscribed_at,
  };
}

function mapContact(row: Row): ContactMessage {
  return {
    id: row.id,
    name: row.sender_name,
    email: row.sender_email,
    subject: row.subject || 'সাধারণ মতামত',
    message: row.message,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

const VIEW_SENT_KEY = 'porishor_view_sent_v1';

function viewSentKey(postId: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return `${day}:${postId}`;
}

/**
 * Counts one open of a published post and returns the stored total.
 *
 * /api/post-view holds the service key and calls increment_post_view(), which is
 * the only writer allowed by the database. If that route is not deployed yet we
 * try the RPC directly, which works once the post_views_total migration grants
 * it to the anon role. Deduped per post per session so a reload does not inflate
 * the count.
 */
export async function recordRemotePostView(postId: string): Promise<number | null> {
  if (!isUuid(postId)) return null;
  const key = viewSentKey(postId);
  try {
    const sent = JSON.parse(sessionStorage.getItem(VIEW_SENT_KEY) || '[]') as string[];
    if (Array.isArray(sent) && sent.includes(key)) return null;
    sessionStorage.setItem(VIEW_SENT_KEY, JSON.stringify([...(Array.isArray(sent) ? sent : []), key].slice(-100)));
  } catch {}

  try {
    const response = await fetch('/api/post-view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId }),
    });
    if (response.ok) {
      const payload = (await response.json()) as { views?: unknown };
      if (typeof payload.views === 'number' && Number.isFinite(payload.views)) return payload.views;
    }
  } catch {}

  if (!isSupabaseConfigured()) return null;
  try {
    const total = await supabaseRequest<number | null>('/rest/v1/rpc/increment_post_view', {
      method: 'POST',
      body: JSON.stringify({ target_post_id: postId }),
    });
    return typeof total === 'number' && Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}

export async function loadRemoteDatabase(current: AppDatabase): Promise<AppDatabase> {
  if (!isSupabaseConfigured()) return current;

  const session = await getValidSupabaseSession().catch(() => null);
  const token = session?.admin_profile ? session.access_token : undefined;
  const admin = Boolean(token);

  const [pillarRows, topicRows, postRows, mediaRows, viewRows, settingsRows, messageRows, newsletterRows, authorRows] = await Promise.all([
    fetchRows('pillars', 'select=id,slug,name_en,name_bn,description,sort_order,is_active&order=sort_order.asc', token),
    fetchRows('topics', 'select=id,pillar_id,slug,name_en,name_bn,description,is_active&order=slug.asc', token),
    fetchPostRows(token),
    fetchRows('media', 'select=id,storage_path,public_url,alt_text,width,height,mime_type,file_size_bytes,created_at&order=created_at.desc', token),
    fetchRows('post_views', 'select=post_id,view_day,view_count', token),
    fetchRows('site_settings', 'select=setting_key,setting_value&setting_key=eq.general&limit=1', token),
    admin
      ? fetchRows('contact_messages', 'select=id,sender_name,sender_email,subject,message,is_read,created_at&order=created_at.desc', token)
      : Promise.resolve([] as Row[]),
    admin
      ? fetchRows('newsletter_subscribers', 'select=id,email,source,is_active,subscribed_at&order=subscribed_at.desc', token)
      : Promise.resolve([] as Row[]),
    // The authors table ships in its own migration; a database without it still loads.
    fetchRows('authors', 'select=id,name,role,bio,photo_url,twitter,facebook,website,is_active,created_at&order=created_at.asc', token)
      .catch(() => [] as Row[]),
  ]);

  const pillars = pillarRows.map((row) => mapPillar(row, current));
  const topicOrder = new Map(current.topics.map((topic, index) => [topic.slug, index]));
  const topics = topicRows.map(mapTopic).sort((a, b) =>
    (topicOrder.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
    (topicOrder.get(b.slug) ?? Number.MAX_SAFE_INTEGER),
  );
  const media = mediaRows.map(mapMedia);
  const mediaById = new Map(media.map((item) => [item.id, item]));
  const viewsByPost = new Map<string, number>();
  const dailyViews = viewRows.map((row) => {
    const count = Number(row.view_count || 0);
    viewsByPost.set(row.post_id, (viewsByPost.get(row.post_id) || 0) + count);
    return { postId: row.post_id, day: String(row.view_day), count };
  });
  const posts = postRows.map((row) => mapPost(row, mediaById, viewsByPost));
  const storedSettings = settingsRows[0]?.setting_value;
  const settings = storedSettings && typeof storedSettings === 'object'
    ? { ...current.settings, ...(storedSettings as Partial<SiteSettings>) }
    : current.settings;

  return {
    ...current,
    pillars,
    topics,
    posts,
    media,
    dailyViews,
    messages: admin ? messageRows.map(mapContact) : [],
    newsletterSubscribers: admin ? newsletterRows.map(mapNewsletterSubscriber) : [],
    authors: authorRows.length ? authorRows.map(mapAuthor) : current.authors,
    settings,
  };
}

async function postJson<T>(path: string, value: unknown, token: string): Promise<T> {
  return supabaseRequest<T>(
    path,
    {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(value),
    },
    token,
  );
}

async function patchJson(path: string, value: unknown, token: string): Promise<void> {
  await supabaseRequest(path, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(value),
  }, token);
}

async function deleteRows(path: string, token: string): Promise<void> {
  await supabaseRequest(path, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }, token);
}

export async function saveRemotePost(post: Post, db: AppDatabase): Promise<void> {
  const session = await adminSession();
  if (!isUuid(post.id)) post.id = uuid();
  if (!isUuid(post.pillarId) || !isUuid(post.topicId)) {
    throw new Error('স্তম্ভ ও বিষয় ডেটাবেস থেকে লোড হয়নি। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।');
  }
  const media = db.media.find((item) => item.dataUrl === post.coverImageUrl || item.id === post.coverImageUrl);
  const payload: Record<string, unknown> = {
    id: post.id,
    slug: post.slug,
    title: post.title,
    summary: post.summary,
    body_html: post.bodyHtml,
    pillar_id: post.pillarId,
    topic_id: post.topicId,
    cover_image_id: media && isUuid(media.id) ? media.id : null,
    cover_alt: post.coverAlt,
    cover_caption: post.coverCaption || '',
    audio_url: post.audioUrl || null,
    audio_title: post.audioTitle || '',
    audio_description: post.audioDescription || '',
    audio_duration_seconds: post.audioDurationSeconds || null,
    audio_file_size_bytes: post.audioFileSizeBytes || null,
    audio_mime_type: post.audioMimeType || null,
    author_name: post.authorName,
    status: post.status,
    is_featured: post.isFeatured,
    featured_order: post.isFeatured ? post.featuredOrder : null,
    word_count: post.wordCount,
    reading_minutes: post.readingMinutes,
    published_at: post.status === 'published' || post.status === 'scheduled' ? post.publishedAt : null,
    scheduled_at: post.status === 'scheduled' ? post.scheduledAt || post.publishedAt : null,
    updated_at: post.updatedAt,
  };
  // The cover layout/credit/tags columns and the pending status ship in their own
  // migration, so a database that has not run it yet must still save the article.
  const withExtras = {
    ...payload,
    cover_layout: post.coverLayout === 'column' ? 'column' : 'full',
    cover_credit: post.coverCredit || '',
    tags: post.tags && post.tags.length ? post.tags : null,
  };
  try {
    await postJson(rowUrl('posts', 'on_conflict=id'), withExtras, session.access_token);
  } catch (error) {
    const message = String(error);
    if (/posts_status_check|invalid input value for enum|status_check/i.test(message)) {
      console.warn('[remoteStore] posts_status_check rejects the pending status; run 20261226090000_authors_tags_and_pending_status.sql. Saving as draft.');
      const status = post.status === 'pending' ? 'draft' : post.status;
      await postJson(rowUrl('posts', 'on_conflict=id'), { ...withExtras, status }, session.access_token)
        .catch(() => postJson(rowUrl('posts', 'on_conflict=id'), { ...payload, status }, session.access_token));
      return;
    }
    if (!/cover_layout|cover_credit|tags|PGRST204|column .* does not exist/i.test(message)) throw error;
    console.warn('[remoteStore] posts table is missing cover_layout/cover_credit/tags; saving without them.');
    await postJson(rowUrl('posts', 'on_conflict=id'), payload, session.access_token);
  }
}

export async function deleteRemotePost(postId: string): Promise<void> {
  const session = await adminSession();
  if (!isUuid(postId)) return;
  await deleteRows(rowUrl('post_views', `post_id=eq.${encodeFilter(postId)}`), session.access_token);
  await deleteRows(rowUrl('posts', `id=eq.${encodeFilter(postId)}`), session.access_token);
}

function mapAuthor(row: Row): Author {
  const role = row.role === 'admin' || row.role === 'editor' ? row.role : 'writer';
  return {
    id: String(row.id),
    name: String(row.name || ''),
    role,
    bio: String(row.bio || ''),
    photoUrl: String(row.photo_url || ''),
    twitter: String(row.twitter || ''),
    facebook: String(row.facebook || ''),
    website: String(row.website || ''),
    isActive: row.is_active !== false,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function isMissingAuthorsTable(error: unknown): boolean {
  return /PGRST205|relation .*authors.* does not exist|Could not find the table/i.test(String(error));
}

export async function saveRemoteAuthor(author: Author): Promise<void> {
  const session = await adminSession();
  if (!isUuid(author.id)) return;
  try {
    await postJson(rowUrl('authors', 'on_conflict=id'), {
      id: author.id,
      name: author.name,
      role: author.role,
      bio: author.bio,
      photo_url: author.photoUrl || null,
      twitter: author.twitter || null,
      facebook: author.facebook || null,
      website: author.website || null,
      is_active: author.isActive,
      created_at: author.createdAt,
    }, session.access_token);
  } catch (error) {
    if (!isMissingAuthorsTable(error)) throw error;
    console.warn('[remoteStore] authors table is missing; run 20261226090000_authors_tags_and_pending_status.sql.');
  }
}

export async function deleteRemoteAuthor(authorId: string): Promise<void> {
  if (!isUuid(authorId)) return;
  const session = await adminSession();
  try {
    await deleteRows(rowUrl('authors', `id=eq.${encodeFilter(authorId)}`), session.access_token);
  } catch (error) {
    if (!isMissingAuthorsTable(error)) throw error;
    console.warn('[remoteStore] authors table is missing; nothing to delete remotely.');
  }
}

export async function saveRemotePillar(pillar: Pillar): Promise<void> {
  const session = await adminSession();
  if (!isUuid(pillar.id)) throw new Error('স্তম্ভের ডেটাবেস আইডি পাওয়া যায়নি।');
  await patchJson(rowUrl('pillars', `id=eq.${encodeFilter(pillar.id)}`), {
    name_bn: pillar.nameBn,
    name_en: pillar.nameEn,
    description: pillar.description,
    sort_order: pillar.sortOrder,
    is_active: pillar.isActive,
    updated_at: new Date().toISOString(),
  }, session.access_token);
}

export async function createRemotePillar(pillar: Pillar): Promise<void> {
  const session = await adminSession();
  if (!isUuid(pillar.id)) pillar.id = uuid();
  await postJson(rowUrl('pillars', 'on_conflict=id'), {
    id: pillar.id,
    slug: pillar.slug,
    name_en: pillar.nameEn,
    name_bn: pillar.nameBn,
    description: pillar.description,
    sort_order: pillar.sortOrder,
    is_active: pillar.isActive,
    tone: pillar.tone,
  }, session.access_token);
}

export async function deleteRemotePillar(pillarId: string): Promise<void> {
  if (!isUuid(pillarId)) return;
  const session = await adminSession();
  await deleteRows(rowUrl('pillars', `id=eq.${encodeFilter(pillarId)}`), session.access_token);
}

export async function deleteRemoteTopic(topicId: string): Promise<void> {
  if (!isUuid(topicId)) return;
  const session = await adminSession();
  await deleteRows(rowUrl('topics', `id=eq.${encodeFilter(topicId)}`), session.access_token);
}

export async function saveRemoteTopic(topic: Topic): Promise<void> {
  const session = await adminSession();
  if (!isUuid(topic.id) || !isUuid(topic.pillarId)) throw new Error('বিষয়ের ডেটাবেস আইডি পাওয়া যায়নি।');
  await patchJson(rowUrl('topics', `id=eq.${encodeFilter(topic.id)}`), {
    pillar_id: topic.pillarId,
    name_bn: topic.nameBn,
    name_en: topic.nameEn,
    description: topic.description,
    is_active: topic.isActive,
    updated_at: new Date().toISOString(),
  }, session.access_token);
}

export async function createRemoteTopic(topic: Topic): Promise<void> {
  const session = await adminSession();
  if (!isUuid(topic.id)) topic.id = uuid();
  if (!isUuid(topic.pillarId)) throw new Error('স্তম্ভের ডেটাবেস আইডি পাওয়া যায়নি।');
  await postJson(rowUrl('topics', 'on_conflict=id'), {
    id: topic.id,
    pillar_id: topic.pillarId,
    slug: topic.slug,
    name_en: topic.nameEn,
    name_bn: topic.nameBn,
    description: topic.description,
    is_active: topic.isActive,
  }, session.access_token);
}

export async function uploadRemoteMedia(item: MediaItem): Promise<void> {
  const session = await adminSession();
  const { url, key } = getSupabaseConfig();
  if (!url || !key) throw new Error('Supabase configuration পাওয়া যায়নি।');
  if (!isUuid(item.id)) item.id = uuid();

  if (!item.dataUrl.startsWith('data:')) {
    throw new Error('মিডিয়া ফাইলের ডেটা পাওয়া যায়নি; আবার আপলোড করুন।');
  }
  const blob = await (await fetch(item.dataUrl)).blob();
  const mimeType = blob.type || item.mimeType || 'image/webp';
  const extension: Record<string, string> = {
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/avif': 'avif',
  };
  const ext = extension[mimeType];
  if (!ext) throw new Error('শুধু WebP, JPEG, PNG বা AVIF ছবি আপলোড করা যাবে।');
  if (blob.size > 5 * 1024 * 1024) throw new Error('ছবির আকার ৫ মেগাবাইটের বেশি হতে পারবে না।');

  const storagePath = `${session.user.id}/${item.id}.${ext}`;
  const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/');
  const upload = await fetch(`${url}/storage/v1/object/editorial-media/${encodedPath}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': mimeType,
      'x-upsert': 'false',
    },
    body: blob,
  });
  if (!upload.ok) {
    const detail = await upload.text();
    throw new Error(detail || `ছবি আপলোড ব্যর্থ হয়েছে (${upload.status})।`);
  }

  const publicUrl = `${url}/storage/v1/object/public/editorial-media/${encodedPath}`;
  item.storagePath = storagePath;
  item.dataUrl = publicUrl;
  item.mimeType = mimeType;
  try {
    await postJson(rowUrl('media', 'on_conflict=id'), {
      id: item.id,
      storage_path: storagePath,
      public_url: publicUrl,
      alt_text: item.altText,
      width: item.width,
      height: item.height,
      mime_type: mimeType,
      file_size_bytes: blob.size,
      uploaded_by: session.user.id,
    }, session.access_token);
  } catch (error) {
    await fetch(`${url}/storage/v1/object/editorial-media`, {
      method: 'DELETE',
      headers: { apikey: key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [storagePath] }),
    }).catch(() => undefined);
    throw error;
  }
}

export async function updateRemoteMediaAlt(id: string, altText: string): Promise<void> {
  const session = await adminSession();
  if (!isUuid(id)) throw new Error('মিডিয়ার ডেটাবেস আইডি পাওয়া যায়নি।');
  await patchJson(rowUrl('media', `id=eq.${encodeFilter(id)}`), { alt_text: altText }, session.access_token);
}

export async function deleteRemoteMedia(item: MediaItem, posts: Post[]): Promise<void> {
  const session = await adminSession();
  if (!isUuid(item.id)) return;
  if (posts.some((post) => post.coverImageUrl === item.dataUrl)) {
    throw new Error('এই ছবিটি কোনো প্রবন্ধে ব্যবহৃত হচ্ছে। আগে প্রবন্ধ থেকে ছবিটি সরান।');
  }
  if (item.storagePath && !item.storagePath.startsWith('static/')) {
    const { url, key } = getSupabaseConfig();
    const response = await fetch(`${url}/storage/v1/object/editorial-media`, {
      method: 'DELETE',
      headers: {
        apikey: key,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [item.storagePath] }),
    });
    if (!response.ok) {
      throw new Error('Storage থেকে ছবিটি মুছে ফেলা যায়নি।');
    }
  }
  await deleteRows(rowUrl('media', `id=eq.${encodeFilter(item.id)}`), session.access_token);
}

export async function saveRemoteContactMessage(message: ContactMessage): Promise<void> {
  // Anonymous visitors have INSERT-only access, so request a minimal response (no SELECT needed).
  await supabaseRequest(
    rowUrl('contact_messages', ''),
    {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        id: message.id,
        sender_name: message.name,
        sender_email: message.email,
        subject: message.subject,
        message: message.message,
        spam_flag: false,
      }),
    },
  );
}

export async function setRemoteMessageRead(id: string, isRead: boolean): Promise<void> {
  const session = await adminSession();
  if (!isUuid(id)) return;
  await patchJson(rowUrl('contact_messages', `id=eq.${encodeFilter(id)}`), { is_read: isRead }, session.access_token);
}

export async function deleteRemoteMessage(id: string): Promise<void> {
  const session = await adminSession();
  if (!isUuid(id)) return;
  await deleteRows(rowUrl('contact_messages', `id=eq.${encodeFilter(id)}`), session.access_token);
}

export async function saveRemoteSettings(settings: SiteSettings): Promise<void> {
  const session = await adminSession();
  await postJson(rowUrl('site_settings', 'on_conflict=setting_key'), {
    setting_key: 'general',
    setting_value: settings,
    updated_at: new Date().toISOString(),
  }, session.access_token);
}


export async function saveRemoteNewsletterSubscriber(
  email: string,
  source: 'homepage' | 'footer',
): Promise<void> {
  // This table deliberately exposes INSERT only to public visitors. Do not request a returned row.
  await supabaseRequest(
    rowUrl('newsletter_subscribers', ''),
    {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ email, source, is_active: true }),
    },
  );
}


/** Upload a podcast audio file to the public bucket; only active admins may upload. */
export async function uploadPodcastAudio(
  file: File,
  postId: string,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; path: string }> {
  const session = await adminSession();
  const allowed = ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/x-m4a'];
  if (!allowed.includes(file.type)) throw new Error('MP3, M4A, AAC, OGG, WAV বা WebM অডিও ফাইল দিন।');
  if (file.size > 200 * 1024 * 1024) throw new Error('অডিও ফাইল ২০০ MB-এর বেশি হতে পারবে না।');
  const { url, key } = getSupabaseConfig();
  const safeName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-90) || 'audio';
  const path = `${postId}/${crypto.randomUUID()}-${safeName}`;
  const endpoint = `${url}/storage/v1/object/porishor-audio/${path.split('/').map(encodeURIComponent).join('/')}`;
  // XMLHttpRequest instead of fetch so the editor can show real upload progress.
  const response = await new Promise<{ ok: boolean; body: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.setRequestHeader('apikey', key);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => resolve({ ok: xhr.status >= 200 && xhr.status < 300, body: xhr.responseText });
    xhr.onerror = () => reject(new Error('নেটওয়ার্ক সমস্যা — অডিও আপলোড করা যায়নি।'));
    xhr.send(file);
  });
  if (!response.ok) {
    let message = 'অডিও আপলোড করা যায়নি।';
    try {
      const body = JSON.parse(response.body);
      message = body.message || body.error || message;
    } catch {}
    throw new Error(message);
  }
  return { url: `${url}/storage/v1/object/public/porishor-audio/${path.split('/').map(encodeURIComponent).join('/')}`, path };
}
