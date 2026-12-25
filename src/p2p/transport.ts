import { SimplePool, type SubCloser } from 'nostr-tools/pool';
import { finalizeEvent, generateSecretKey, type NostrEvent } from 'nostr-tools/pure';

import { inboxId } from '@/p2p/crypto';
import { KIND_EPHEMERAL, KIND_STORED, RELAYS, STORED_TTL_S } from '@/p2p/relays';

const relays = [...RELAYS];
let pool: SimplePool | null = null;
const getPool = () => (pool ??= new SimplePool());

/** Wrap an already-sealed envelope in a Nostr event signed by a throwaway key (unlinkable sender). */
export function wrap(recipientPeerId: string, envelope: string, ephemeral: boolean): NostrEvent {
  const now = Math.floor(Date.now() / 1000);
  const tags = [['p', inboxId(recipientPeerId)]];
  if (!ephemeral) tags.push(['expiration', String(now + STORED_TTL_S)]);
  return finalizeEvent({ kind: ephemeral ? KIND_EPHEMERAL : KIND_STORED, created_at: now, tags, content: envelope }, generateSecretKey());
}

/** Resolves true as soon as ANY relay accepts the event (the rest keep going in the background); false if all reject. */
export function publish(ev: NostrEvent): Promise<boolean> {
  const attempts = getPool().publish(relays, ev);
  return new Promise((resolve) => {
    let failed = 0;
    for (const a of attempts) {
      a.then(
        () => resolve(true),
        () => {
          failed += 1;
          if (failed === attempts.length) resolve(false);
        },
      );
    }
  });
}

export function subscribeInbox(myPeerId: string, since: number, onEvent: (ev: NostrEvent) => void): SubCloser {
  return getPool().subscribeMany(relays, { kinds: [KIND_STORED, KIND_EPHEMERAL], '#p': [inboxId(myPeerId)], since }, { onevent: onEvent });
}

export function connectedRelayCount(): number {
  if (!pool) return 0;
  let n = 0;
  pool.listConnectionStatus().forEach((ok) => {
    if (ok) n++;
  });
  return n;
}

export function shutdown() {
  pool?.close(relays);
  pool = null;
}

/**
 * One-off inbox read (no live subscription): every stored event for `peerId` since `since`, from
 * all relays, resolving at end-of-stored-events or after `maxWait` ms. Used by the quiet unread
 * check of accounts that aren't open — nothing is acknowledged, so the real engine gets them later.
 */
export function queryInbox(peerId: string, since: number, maxWait = 8000): Promise<NostrEvent[]> {
  return getPool().querySync(relays, { kinds: [KIND_STORED], '#p': [inboxId(peerId)], since }, { maxWait });
}
