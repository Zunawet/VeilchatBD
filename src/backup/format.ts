/**
 * Backup snapshot format + trimming. Pure (no React Native imports) so it can be unit-tested in Node.
 */
import type { Identity } from '@/p2p/identity';
import type { ChatPreview } from '@/store/chats';
import type { Message } from '@/store/types';

export const SNAPSHOT_VERSION = 1;

export type Snapshot = {
  v: typeof SNAPSHOT_VERSION;
  /** epoch ms when taken */
  at: number;
  email: string;
  secret: string;
  identity: Identity;
  /** profile photo bytes (jpeg, base64) when the avatar is a local file */
  avatarData?: string;
  chats: ChatPreview[];
  messages: Record<string, Message[]>;
  /** Veilgram: Saved Messages + chat-list organisation (optional — older backups have none) */
  wegram?: { saved: { id: string; text: string; ts: number; forwardedFrom?: string }[]; pinned: string[]; archived: string[] };
};

export function isSnapshot(x: unknown): x is Snapshot {
  const s = x as Partial<Snapshot> | null;
  return (
    !!s &&
    s.v === SNAPSHOT_VERSION &&
    typeof s.secret === 'string' &&
    /^[0-9a-f]{64}$/.test(s.secret) &&
    !!s.identity &&
    typeof s.identity.publicKey === 'string' &&
    Array.isArray(s.chats) &&
    typeof s.messages === 'object'
  );
}

/**
 * Make a snapshot pass `fits` (e.g. "encrypted size ≤ relay limit"): drop the photo first (relays keep
 * it in its own event), then the oldest messages (across all chats, newest kept) — friends, groups and the identity always stay.
 */
export function trimSnapshot(s: Snapshot, fits: (json: string) => boolean): Snapshot {
  const ok = (x: Snapshot) => fits(JSON.stringify(x));
  if (ok(s)) return s;
  const avatar = s.identity.avatar?.startsWith('data:') ? undefined : s.identity.avatar;
  let out: Snapshot = { ...s, avatarData: undefined, identity: { ...s.identity, avatar } };
  if (ok(out)) return out;
  const all = Object.values(out.messages)
    .flat()
    .sort((a, b) => b.ts - a.ts);
  // binary search the number of newest messages that fit
  let lo = 0;
  let hi = all.length;
  const build = (n: number): Snapshot => {
    const ids = new Set(all.slice(0, n).map((m) => m.id + '|' + m.chatId));
    const messages: Record<string, Message[]> = {};
    for (const [chatId, list] of Object.entries(s.messages)) {
      const kept = list.filter((m) => ids.has(m.id + '|' + m.chatId));
      if (kept.length) messages[chatId] = kept;
    }
    return { ...out, messages };
  };
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ok(build(mid))) lo = mid;
    else hi = mid - 1;
  }
  out = build(lo);
  return out;
}

