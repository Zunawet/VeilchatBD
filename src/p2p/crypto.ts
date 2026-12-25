/**
 * Veilchat v1 envelope (wire labels keep the original "echat/v1/…" strings) — see docs/PROTOCOL.md.
 *
 *  outer  = ephPub(32) ‖ nonce(24) ‖ XChaCha20-Poly1305(k_seal, innerJSON)
 *           k_seal = HKDF-SHA256(X25519(eph, R_box), salt = ephPub ‖ R_box, info = "echat/v1/seal")
 *  inner  = { f: senderEdPub, n: nonce(24) b64, c: XChaCha20-Poly1305(k_box, payloadJSON) b64 }
 *           k_box  = HKDF-SHA256(X25519(S_box, R_box), salt = sort(S_ed, R_ed), info = "echat/v1/box")
 *
 * The outer layer hides the sender from relays (sealed box); the inner static-DH box
 * authenticates the sender (only S or R can compute k_box). No forward secrecy — Double
 * Ratchet is deferred (documented trade-off).
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { ed25519, x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';

const SEAL_INFO = utf8ToBytes('echat/v1/seal');
const BOX_INFO = utf8ToBytes('echat/v1/box');
const INBOX_TAG = utf8ToBytes('echat/v1/inbox');
const KEY_LEN = 32;
const NONCE_LEN = 24;

export type Keys = { edSecret: Uint8Array; edPublic: Uint8Array };

export function keysFromSecretHex(secretHex: string): Keys {
  const edSecret = hexToBytes(secretHex);
  return { edSecret, edPublic: ed25519.getPublicKey(edSecret) };
}

const boxPub = (edPub: Uint8Array) => ed25519.utils.toMontgomery(edPub);
const boxSec = (edSec: Uint8Array) => ed25519.utils.toMontgomerySecret(edSec);

/** Relay-visible mailbox id for a peer: sha256("echat/v1/inbox" ‖ edPub), hex. Unlinkable to the key without knowing it. */
export function inboxId(edPubHex: string): string {
  return bytesToHex(sha256(concatBytes(INBOX_TAG, hexToBytes(edPubHex))));
}

export function isPeerId(s: string): boolean {
  if (!/^[0-9a-f]{64}$/.test(s)) return false;
  try {
    ed25519.Point.fromHex(s);
    return true;
  } catch {
    return false;
  }
}

function b64(u: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}
function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const enc = new TextEncoder();
const dec = new TextDecoder();

function boxKey(me: Keys, peerEdPub: Uint8Array): Uint8Array {
  const shared = x25519.getSharedSecret(boxSec(me.edSecret), boxPub(peerEdPub));
  const [a, b] = [bytesToHex(me.edPublic), bytesToHex(peerEdPub)].sort();
  return hkdf(sha256, shared, concatBytes(hexToBytes(a), hexToBytes(b)), BOX_INFO, KEY_LEN);
}

/** Encrypt `payload` from `me` to `recipientEdPubHex`. Returns base64 envelope. */
export function seal(me: Keys, recipientEdPubHex: string, payload: unknown): string {
  const rEd = hexToBytes(recipientEdPubHex);
  const rBox = boxPub(rEd);
  // inner (authenticated) box
  const n2 = randomBytes(NONCE_LEN);
  const c2 = xchacha20poly1305(boxKey(me, rEd), n2).encrypt(enc.encode(JSON.stringify(payload)));
  const inner = enc.encode(JSON.stringify({ f: bytesToHex(me.edPublic), n: b64(n2), c: b64(c2) }));
  // outer (anonymous) seal
  const ephSec = x25519.utils.randomSecretKey();
  const ephPub = x25519.getPublicKey(ephSec);
  const k = hkdf(sha256, x25519.getSharedSecret(ephSec, rBox), concatBytes(ephPub, rBox), SEAL_INFO, KEY_LEN);
  const n1 = randomBytes(NONCE_LEN);
  const c1 = xchacha20poly1305(k, n1).encrypt(inner);
  return b64(concatBytes(ephPub, n1, c1));
}

export type Opened = { from: string; payload: unknown };

/** Decrypt an envelope addressed to `me`. Returns null if it is not for us or was tampered with. */
export function open(me: Keys, envelopeB64: string): Opened | null {
  try {
    const raw = unb64(envelopeB64);
    if (raw.length < KEY_LEN + NONCE_LEN + 16) return null;
    const ephPub = raw.subarray(0, KEY_LEN);
    const n1 = raw.subarray(KEY_LEN, KEY_LEN + NONCE_LEN);
    const c1 = raw.subarray(KEY_LEN + NONCE_LEN);
    const myBoxSec = boxSec(me.edSecret);
    const myBoxPub = boxPub(me.edPublic);
    const k = hkdf(sha256, x25519.getSharedSecret(myBoxSec, ephPub), concatBytes(ephPub, myBoxPub), SEAL_INFO, KEY_LEN);
    const inner = JSON.parse(dec.decode(xchacha20poly1305(k, n1).decrypt(c1))) as { f?: unknown; n?: unknown; c?: unknown };
    if (typeof inner.f !== 'string' || typeof inner.n !== 'string' || typeof inner.c !== 'string' || !isPeerId(inner.f)) return null;
    const sEd = hexToBytes(inner.f);
    const pt = xchacha20poly1305(boxKey(me, sEd), unb64(inner.n)).decrypt(unb64(inner.c));
    return { from: inner.f, payload: JSON.parse(dec.decode(pt)) as unknown };
  } catch {
    return null;
  }
}
