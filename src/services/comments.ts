/**
 * Reader comments, profile and account-menu data.
 *
 * Everything goes through /api/* so the browser never needs the service role
 * key; the reader's Supabase session travels as a Bearer token.
 */

import { getValidSupabaseSession } from './supabaseClient';
import { getSignedInReader, signOutReader } from './readerPrefs';

export interface ArticleComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface CommentsResult {
  comments: ArticleComment[];
  ready: boolean;
}

/** An expired refresh token also has to drop the local card, or the header lies. */
function clearExpiredSession(): void {
  signOutReader();
  document.dispatchEvent(new CustomEvent('porishor:auth-changed'));
}

async function accessToken(): Promise<string | null> {
  try {
    const session = await getValidSupabaseSession();
    return session?.access_token ?? null;
  } catch {
    clearExpiredSession();
    return null;
  }
}

export async function loadComments(postId: string): Promise<CommentsResult> {
  const response = await fetch(`/api/comments?postId=${encodeURIComponent(postId)}`);
  const payload = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    comments?: ArticleComment[];
    ready?: boolean;
  };
  if (!response.ok || !payload.ok) throw new Error('মন্তব্য লোড করা যায়নি।');
  return { comments: payload.comments || [], ready: payload.ready !== false };
}

export interface PostCommentResult {
  pending: boolean;
  comment: ArticleComment | null;
}

export async function postComment(postId: string, body: string): Promise<PostCommentResult> {
  const token = await accessToken();
  if (!token) throw new Error('মন্তব্য করতে আগে সাইন-ইন করুন।');

  const response = await fetch('/api/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ postId, body }),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    pending?: boolean;
    comment?: ArticleComment | null;
    message?: string;
    code?: string;
  };

  if (response.status === 401) {
    clearExpiredSession();
    throw new Error('আপনার সেশন শেষ হয়ে গেছে — আবার সাইন-ইন করুন।');
  }
  if (!response.ok || !payload.ok) throw new Error(payload.message || 'মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।');
  return { pending: Boolean(payload.pending), comment: payload.comment || null };
}

export async function deleteComment(id: string): Promise<void> {
  const token = await accessToken();
  if (!token) throw new Error('আবার সাইন-ইন করুন।');
  const response = await fetch(`/api/comments?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    clearExpiredSession();
    throw new Error('আপনার সেশন শেষ হয়ে গেছে — আবার সাইন-ইন করুন।');
  }
  if (!response.ok) throw new Error('মন্তব্য মুছে ফেলা যায়নি।');
}

export async function loadMyComments(): Promise<ArticleComment[]> {
  const reader = getSignedInReader();
  const token = await accessToken();
  if (!reader || !token) return [];
  const response = await fetch('/api/comments?mine=1', { headers: { Authorization: `Bearer ${token}` } });
  const payload = (await response.json().catch(() => ({}))) as { comments?: ArticleComment[] };
  return response.ok ? payload.comments || [] : [];
}

export interface ReaderProfile {
  displayName: string;
  avatarUrl: string;
  email: string;
}

export async function loadReaderProfile(): Promise<ReaderProfile | null> {
  const token = await accessToken();
  const reader = getSignedInReader();
  if (!token || !reader) return null;
  const response = await fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) return { displayName: reader.name, avatarUrl: '', email: reader.email };
  const payload = (await response.json()) as { profile?: { displayName?: string; avatarUrl?: string; email?: string } };
  return {
    displayName: payload.profile?.displayName || reader.name,
    avatarUrl: payload.profile?.avatarUrl || '',
    email: payload.profile?.email || reader.email,
  };
}

export async function saveReaderProfile(patch: { displayName?: string; avatarUrl?: string }): Promise<void> {
  const token = await accessToken();
  if (!token) throw new Error('আবার সাইন-ইন করুন।');
  const response = await fetch('/api/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });
  if (response.status === 401) {
    clearExpiredSession();
    throw new Error('আপনার সেশন শেষ হয়ে গেছে — আবার সাইন-ইন করুন।');
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(payload.message || 'প্রোফাইল সংরক্ষণ করা যায়নি।');
  }
}
