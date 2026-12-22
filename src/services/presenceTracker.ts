/**
 * Realtime Active Readers Tracker for Porishor (পরিসর)
 *
 * Uses BroadcastChannel + localStorage heartbeat to accurately count live
 * open tabs/windows reading the same article slug with zero fake numbers.
 * To upgrade to global multi-device counts, replace the transport inside
 * trackActiveReaders() with Supabase Realtime Presence or Firebase RTDB.
 */

const PRESENCE_PREFIX = 'porishor_presence_v1:';
const HEARTBEAT_MS = 4000;
const STALE_MS = 12000;

interface PresenceMessage {
  type: 'join' | 'heartbeat' | 'leave';
  slug: string;
  tabId: string;
  ts: number;
}

type PresenceMap = Record<string, number>;

function createTabId(): string {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
  } catch {}
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function readPresenceMap(slug: string): PresenceMap {
  try {
    const raw = localStorage.getItem(`${PRESENCE_PREFIX}${slug}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PresenceMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePresenceMap(slug: string, map: PresenceMap): void {
  try {
    if (Object.keys(map).length === 0) {
      localStorage.removeItem(`${PRESENCE_PREFIX}${slug}`);
    } else {
      localStorage.setItem(`${PRESENCE_PREFIX}${slug}`, JSON.stringify(map));
    }
  } catch {}
}

function pruneAndCount(slug: string, now = Date.now()): number {
  const map = readPresenceMap(slug);
  let changed = false;
  for (const [id, lastSeen] of Object.entries(map)) {
    if (typeof lastSeen !== 'number' || now - lastSeen > STALE_MS) {
      delete map[id];
      changed = true;
    }
  }
  if (changed) writePresenceMap(slug, map);
  return Math.max(1, Object.keys(map).length);
}

export function trackActiveReaders(
  slug: string,
  onCountChange: (count: number) => void,
): () => void {
  const tabId = createTabId();
  let disposed = false;

  const markAlive = () => {
    if (disposed) return;
    const now = Date.now();
    const map = readPresenceMap(slug);
    map[tabId] = now;
    writePresenceMap(slug, map);
    onCountChange(pruneAndCount(slug, now));
  };

  const markGone = () => {
    const map = readPresenceMap(slug);
    if (tabId in map) {
      delete map[tabId];
      writePresenceMap(slug, map);
    }
  };

  let channel: BroadcastChannel | null = null;
  const post = (type: PresenceMessage['type']) => {
    if (!channel) return;
    try {
      const msg: PresenceMessage = { type, slug, tabId, ts: Date.now() };
      channel.postMessage(msg);
    } catch {}
  };

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`porishor-readers-${slug}`);
      channel.addEventListener('message', (ev: MessageEvent<PresenceMessage>) => {
        if (disposed || !ev.data || ev.data.slug !== slug) return;
        const map = readPresenceMap(slug);
        if (ev.data.type === 'leave') {
          delete map[ev.data.tabId];
        } else {
          map[ev.data.tabId] = ev.data.ts || Date.now();
        }
        map[tabId] = Date.now();
        writePresenceMap(slug, map);
        onCountChange(pruneAndCount(slug));
      });
    }
  } catch {
    channel = null;
  }

  const onStorage = (ev: StorageEvent) => {
    if (disposed || ev.key !== `${PRESENCE_PREFIX}${slug}`) return;
    onCountChange(pruneAndCount(slug));
  };

  const onPageHide = () => {
    markGone();
    post('leave');
  };

  const onVisibility = () => {
    if (!document.hidden && !disposed) {
      markAlive();
      post('heartbeat');
    }
  };

  markAlive();
  post('join');

  const timer = window.setInterval(() => {
    if (disposed) return;
    markAlive();
    post('heartbeat');
  }, HEARTBEAT_MS);

  window.addEventListener('storage', onStorage);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('beforeunload', onPageHide);
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    if (disposed) return;
    disposed = true;
    window.clearInterval(timer);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('beforeunload', onPageHide);
    document.removeEventListener('visibilitychange', onVisibility);
    markGone();
    post('leave');
    try {
      channel?.close();
    } catch {}
  };
}
