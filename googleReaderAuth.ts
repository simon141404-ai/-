import { getSupabaseConfig } from './supabaseClient';
const READER_KEY = 'porishor_reader_auth_v1';
const SESSION_KEY = 'porishor_google_reader_session_v1';
type GoogleSession = { access_token: string; refresh_token: string; expires_at: number };
export function startGoogleReaderSignIn(): void {
 const { url } = getSupabaseConfig(); const redirectTo = window.location.origin + window.location.pathname + window.location.search;
 const target = new URL(url + '/auth/v1/authorize'); target.searchParams.set('provider','google'); target.searchParams.set('redirect_to',redirectTo); window.location.assign(target.toString());
}
export async function completeGoogleReaderSignIn(): Promise<void> {
 if (!window.location.hash.includes('access_token=')) return; const params = new URLSearchParams(window.location.hash.slice(1)); const access = params.get('access_token'); const refresh = params.get('refresh_token'); const expires = Number(params.get('expires_in') || 3600); if (!access || !refresh) return;
 const { url, key } = getSupabaseConfig(); const response = await fetch(url + '/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+access}}); if (!response.ok) throw new Error('Google অ্যাকাউন্ট যাচাই করা যায়নি।');
 const user = await response.json(); const email = String(user.email || ''); const name = String(user.user_metadata?.full_name || user.user_metadata?.name || email.split('@')[0] || 'পাঠক');
 const profileResponse = await fetch(url + '/rest/v1/reader_profiles?on_conflict=user_id',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+access,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:user.id,email,display_name:name,avatar_url:user.user_metadata?.avatar_url || user.user_metadata?.picture || null})});
 if (!profileResponse.ok) throw new Error('পাঠক প্রোফাইল সংরক্ষণ করা যায়নি।');
 localStorage.setItem(READER_KEY,JSON.stringify({email,name,signedInAt:new Date().toISOString(),provider:'google',userId:user.id}));
 localStorage.setItem(SESSION_KEY,JSON.stringify({access_token:access,refresh_token:refresh,expires_at:Date.now()+expires*1000} satisfies GoogleSession));
 window.history.replaceState({},document.title,window.location.pathname+window.location.search);
}
export async function signOutGoogleReader(): Promise<void> {
 let session: GoogleSession | null = null; try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as GoogleSession | null; } catch {} localStorage.removeItem(SESSION_KEY); if (!session?.access_token) return;
 const { url, key } = getSupabaseConfig(); await fetch(url+'/auth/v1/logout',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+session.access_token}}).catch(()=>undefined);
}
export async function restoreGoogleReaderSession(): Promise<void> {
 let session: GoogleSession | null = null; try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as GoogleSession | null; } catch {}
 if (!session) return; if (session.expires_at > Date.now() + 60000) return;
 const { url, key } = getSupabaseConfig();
 try {
  const response = await fetch(url + '/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:session.refresh_token})});
  if (!response.ok) throw new Error('Reader session refresh failed');
  const next = await response.json(); localStorage.setItem(SESSION_KEY,JSON.stringify({access_token:next.access_token,refresh_token:next.refresh_token,expires_at:Date.now()+Number(next.expires_in || 3600)*1000}));
 } catch { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(READER_KEY); }
}