/**
 * Minimal RS256 JWT verification (PKCS#1 v1.5 + SHA-256) with BigInt — works on Hermes,
 * which has no WebCrypto. Used to check Firebase-signed phone proofs client-side.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

export type Jwk = { kid: string; n: string; e: string; kty: string };
export type JwtClaims = Record<string, unknown>;

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const toBig = (u: Uint8Array) => (u.length ? BigInt(`0x${bytesToHex(u)}`) : 0n);

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

/** DER DigestInfo prefix for SHA-256 (RFC 8017 §9.2 note 1). */
const SHA256_PREFIX = '3031300d060960864801650304020105000420';

function rsaVerify(jwk: Jwk, data: Uint8Array, sig: Uint8Array): boolean {
  const nBytes = b64urlToBytes(jwk.n);
  const n = toBig(nBytes);
  const e = toBig(b64urlToBytes(jwk.e));
  const k = nBytes[0] === 0 ? nBytes.length - 1 : nBytes.length;
  if (sig.length !== k) return false;
  const m = modPow(toBig(sig), e, n).toString(16).padStart(k * 2, '0');
  const t = SHA256_PREFIX + bytesToHex(sha256(data));
  const ps = 'ff'.repeat(k - 3 - t.length / 2);
  return m === `0001${ps}00${t}`;
}

/** Returns the claims if the signature is valid for one of `keys`, else null. Does NOT check claims. */
export function verifyRs256(token: string, keys: Jwk[]): JwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))) as { alg?: string; kid?: string };
    if (header.alg !== 'RS256') return null;
    const jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
    if (!jwk) return null;
    if (!rsaVerify(jwk, new TextEncoder().encode(`${parts[0]}.${parts[1]}`), b64urlToBytes(parts[2]))) return null;
    return JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))) as JwtClaims;
  } catch {
    return null;
  }
}
