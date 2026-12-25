/**
 * Backup encryption: deflate, then XChaCha20-Poly1305 with a 24-byte random nonce.
 *   blob = base64( nonce(24) ‖ XChaCha20-Poly1305(key, deflate(utf8(text))) )
 * Chat JSON compresses 5–10×, so far more history fits the relays' ~64 KB event limit.
 * Base64 is done in chunks so multi-megabyte backups don't build huge intermediate strings.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { concatBytes, randomBytes } from '@noble/hashes/utils.js';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';

const NONCE_LEN = 24;
const CHUNK = 0x8000;

export function toB64(u: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < u.length; i += CHUNK) parts.push(String.fromCharCode(...u.subarray(i, i + CHUNK)));
  return btoa(parts.join(''));
}

export function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const TAG_LEN = 16;
const b64Len = (bytes: number) => 4 * Math.ceil(bytes / 3);

/** length of sealText(…, text) without encrypting (compression is deterministic) */
export function sealedLength(text: string): number {
  return b64Len(NONCE_LEN + deflateSync(strToU8(text), { level: 6 }).length + TAG_LEN);
}

/** encrypt a UTF-8 string → base64 blob */
export function sealText(key: Uint8Array, text: string): string {
  const nonce = randomBytes(NONCE_LEN);
  return toB64(concatBytes(nonce, xchacha20poly1305(key, nonce).encrypt(deflateSync(strToU8(text), { level: 6 }))));
}

/** decrypt a base64 blob; throws if the key is wrong or the blob was modified */
export function openText(key: Uint8Array, blob: string): string {
  const raw = fromB64(blob);
  if (raw.length <= NONCE_LEN) throw new Error('backup blob too short');
  return strFromU8(inflateSync(xchacha20poly1305(key, raw.subarray(0, NONCE_LEN)).decrypt(raw.subarray(NONCE_LEN))));
}
