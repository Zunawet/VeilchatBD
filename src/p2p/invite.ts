import { isPeerId } from '@/p2p/crypto';

/**
 * Invite link: veilchat://add/<peerId>?n=<display name>  (old echat:// links from We-chat ≤ 1.4.3 still work).
 * On the web build it is an https link to this same site (/add/<peerId>?n=…), so it can be opened
 * in any browser window — e.g. a second (private) window acting as the friend.
 */
export function inviteLink(peerId: string, name: string): string {
  const path = `add/${peerId}?n=${encodeURIComponent(name)}`;
  // web build only (React Native has no `document`)
  if (typeof document !== 'undefined' && typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) return `${window.location.origin}/${path}`;
  return `veilchat://${path}`;
}

let pending: { peerId: string; name?: string } | null = null;
/** an invite opened before sign-in; consumed by completeSignIn */
export function setPendingInvite(v: { peerId: string; name?: string } | null) {
  pending = v;
}
export function takePendingInvite(): { peerId: string; name?: string } | null {
  const v = pending;
  pending = null;
  return v;
}

/** Accepts an invite link (veilchat://, legacy echat://, or web https://…/add/…) or a bare 64-hex peer id anywhere in pasted text. */
export function parseInvite(text: string): { peerId: string; name?: string } | null {
  const link = /(?:(?:veilchat|echat):\/\/|https?:\/\/[^\s/]+\/)add\/([0-9a-fA-F]{64})(?:\?n=([^\s&]*))?/.exec(text);
  if (link) {
    const peerId = link[1].toLowerCase();
    if (!isPeerId(peerId)) return null;
    let name: string | undefined;
    try {
      name = link[2] ? decodeURIComponent(link[2]).slice(0, 64) : undefined;
    } catch {
      name = undefined;
    }
    return { peerId, name };
  }
  const bare = /\b([0-9a-fA-F]{64})\b/.exec(text);
  if (bare && isPeerId(bare[1].toLowerCase())) return { peerId: bare[1].toLowerCase() };
  return null;
}
