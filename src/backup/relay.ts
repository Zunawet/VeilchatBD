/**
 * End-to-end encrypted backup on the public Nostr relays (NIP-78, kind 30078, parameterized replaceable).
 *
 *   master  = scrypt(password, salt = "echat/v1/backup|" + firebaseUid, N=2^14, r=8, p=1, 32 bytes)
 *   encKey  = HKDF-SHA256(master, info = "echat/v1/backup-enc")
 *   signKey = HKDF-SHA256(master, info = "echat/v1/backup-sign")   (secp256k1 → event author)
 *   d       = "echat/v1/backup/" + sha256("echat/v1/backup|" + uid)
 *   content = base64(nonce ‖ XChaCha20-Poly1305(encKey, deflate(snapshotJSON)))   ≤ RELAY_MAX_CONTENT
 *
 * Only someone with the password can derive the author key (to find *their* event among any
 * spoofed ones with the same d-tag) and the encryption key. Relays don't promise to keep data
 * forever, so the app re-publishes on every backup. Three of our four relays reject events over
 * ~64 KB (measured 2026-12-04), so the snapshot is trimmed to fit.
 */
import { hkdf } from '@noble/hashes/hkdf.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { SimplePool } from 'nostr-tools/pool';
import { finalizeEvent, getPublicKey, type Event } from 'nostr-tools/pure';

import { openText, sealedLength, sealText } from '@/backup/codec';
import { RELAYS } from '@/p2p/relays';

const KIND_APP_DATA = 30078;
const LOOKUP_WAIT_MS = 5000;
/** content limit that every relay accepted (60 000 OK, 100 000 rejected by 3 of 4) */
export const RELAY_MAX_CONTENT = 58_000;
/** trimSnapshot predicate: does this JSON fit one relay event once compressed + encrypted? */
export const fitsRelay = (json: string) => sealedLength(json) <= RELAY_MAX_CONTENT;
const SCRYPT = { N: 2 ** 14, r: 8, p: 1, dkLen: 32 } as const;

/** 'backup' = the snapshot; 'avatar' = the profile photo on its own (so a full backup never pushes it out) */
export type RelaySlot = 'backup' | 'avatar';

export function backupTag(uid: string, slot: RelaySlot = 'backup'): string {
  return `echat/v1/${slot}/${bytesToHex(sha256(utf8ToBytes(`echat/v1/backup|${uid}`)))}`;
}

/** Slow on purpose (password stretching): ~1–3 s on a phone. */
export async function deriveMaster(password: string, uid: string): Promise<Uint8Array> {
  return scryptAsync(utf8ToBytes(password), utf8ToBytes(`echat/v1/backup|${uid}`), { ...SCRYPT, asyncTick: 20 });
}

const encKey = (master: Uint8Array) => hkdf(sha256, master, undefined, utf8ToBytes('echat/v1/backup-enc'), 32);
const signKey = (master: Uint8Array) => hkdf(sha256, master, undefined, utf8ToBytes('echat/v1/backup-sign'), 32);

export async function publishRelayBackup(master: Uint8Array, uid: string, json: string, slot: RelaySlot = 'backup'): Promise<boolean> {
  const content = sealText(encKey(master), json);
  if (content.length > RELAY_MAX_CONTENT) return false;
  const ev = finalizeEvent({ kind: KIND_APP_DATA, created_at: Math.floor(Date.now() / 1000), tags: [['d', backupTag(uid, slot)]], content }, signKey(master));
  const pool = new SimplePool();
  try {
    const r = await Promise.allSettled(pool.publish([...RELAYS], ev));
    return r.some((x) => x.status === 'fulfilled');
  } finally {
    pool.close([...RELAYS]);
  }
}

/** Every event carrying this account's backup tag (may include spoofed ones — checked on decrypt). */
export async function findRelayBackups(uid: string, slot: RelaySlot = 'backup'): Promise<Event[]> {
  const pool = new SimplePool();
  try {
    return await pool.querySync([...RELAYS], { kinds: [KIND_APP_DATA], '#d': [backupTag(uid, slot)] }, { maxWait: LOOKUP_WAIT_MS });
  } catch {
    return [];
  } finally {
    pool.close([...RELAYS]);
  }
}

/** Decrypt the newest event written with this password; null = none matches the password. */
export function openRelayBackup(master: Uint8Array, events: Event[]): string | null {
  const author = getPublicKey(signKey(master));
  const mine = events.filter((e) => e.pubkey === author).sort((a, b) => b.created_at - a.created_at);
  for (const ev of mine) {
    try {
      return openText(encKey(master), ev.content);
    } catch {
      /* tampered / wrong key — try the next one */
    }
  }
  return null;
}
