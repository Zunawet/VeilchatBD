/**
 * Email → peer directory on public Nostr relays (NIP-78, kind 30078, parameterized replaceable).
 *
 *   d       = "echat/v1/email/" + sha256("echat/v1/email|" + lower-cased email)
 *   content = { v: 1, peer: <Ed25519 hex>, name, proof: <Firebase ID token> }
 *   author  = secp256k1 key derived from the identity secret (HKDF) → re-publishing replaces.
 *
 * The proof is published only AFTER the token has expired (created_at ≥ exp). A Firebase ID token is a
 * bearer credential for its hour of life (it would open the owner's Firestore backup), so a live one
 * must never reach a public relay. Expired tokens still carry Google's signature, which is all a
 * reader needs to check the email claim. Consequence: a brand-new account becomes findable by email
 * about an hour after it signs in (invite links work immediately). Listings from We-chat ≤ 1.4.3
 * (created within the token's first hour) are still accepted so older clients stay discoverable.
 *
 * A listing is accepted only if `proof` is a Google-signed Firebase ID token for OUR project whose
 * `email` equals the searched address. Firebase allows one account per address, so the token proves
 * the lister owns that account. `email_verified` (Google accounts, or password accounts after the
 * emailed link) is surfaced as `verified`; when a verified listing exists for an address, unverified
 * ones are dropped, so a squatter can never shadow the real owner once they verify. Hashing hides addresses from casual relay
 * browsing but, as with any contact-discovery scheme, a known address can be checked.
 * Lookup is exact-match on a full address (prefix search is impossible without a server).
 */
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { SimplePool } from 'nostr-tools/pool';
import { finalizeEvent } from 'nostr-tools/pure';

import { firebaseConfig, firebaseConfigured } from '@/auth/config';
import { normalizeEmail } from '@/utils/email';
import { isPeerId } from '@/p2p/crypto';
import { verifyRs256, type Jwk } from '@/p2p/jwt';
import { RELAYS } from '@/p2p/relays';

const KIND_APP_DATA = 30078;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const LOOKUP_WAIT_MS = 4000;
/** legacy (≤ 1.4.3) listings: published within the token's first hour of life */
const PROOF_WINDOW_S = 3600;
/** current listings: published after expiry, within this many seconds of it */
export const EXPIRED_PROOF_WINDOW_S = 14 * 24 * 3600;
/** clock-skew allowance */
const SKEW_S = 60;

export type DirectoryHit = { peerId: string; name: string; email: string; verified: boolean };
/** a hit plus the issue time of the proof that backs it */
export type RankedHit = DirectoryHit & { iat: number };

/**
 * Keep only the account's CURRENT identity.
 *
 * Every fresh install that doesn't restore a backup creates a new identity, and each one leaves its own
 * listing for the same email on the relays — so one person could show up many times, with the old
 * entries pointing at keys nobody reads any more. Each listing's proof is a Firebase ID token for that
 * account; the identity holding the newest token (highest `iat`) is the one still signing in, so it wins.
 * Verified listings beat unverified ones. If several peers carry the very same newest token, a proof was
 * copied (see SECURITY.md) and we can't tell who is real, so all of them are returned.
 */
export function pickCurrent(hits: RankedHit[]): DirectoryHit[] {
  const pool = hits.some((h) => h.verified) ? hits.filter((h) => h.verified) : hits;
  if (!pool.length) return [];
  const newest = Math.max(...pool.map((h) => h.iat));
  return pool.filter((h) => h.iat === newest).map(({ iat: _iat, ...h }) => h);
}

export function emailTag(email: string): string {
  const e = normalizeEmail(email);
  return `echat/v1/email/${bytesToHex(sha256(utf8ToBytes(`echat/v1/email|${e}`)))}`;
}

let jwksCache: { at: number; keys: Jwk[] } | null = null;
async function googleKeys(): Promise<Jwk[]> {
  if (jwksCache && Date.now() - jwksCache.at < 3_600_000) return jwksCache.keys;
  const res = await fetch(JWKS_URL);
  const body = (await res.json()) as { keys?: Jwk[] };
  jwksCache = { at: Date.now(), keys: body.keys ?? [] };
  return jwksCache.keys;
}

/** null = invalid proof; otherwise whether the address is verified */
export function proofStatus(claims: Record<string, unknown> | null, email: string, createdAt: number): { verified: boolean } | null {
  if (!claims || !firebaseConfigured()) return null;
  const iat = typeof claims.iat === 'number' ? claims.iat : 0;
  const exp = typeof claims.exp === 'number' ? claims.exp : 0;
  const legacy = iat > 0 && createdAt >= iat - SKEW_S && createdAt <= iat + PROOF_WINDOW_S;
  const expired = exp > 0 && createdAt >= exp && createdAt <= exp + EXPIRED_PROOF_WINDOW_S;
  const ok =
    claims.iss === `https://securetoken.google.com/${firebaseConfig.projectId}` &&
    claims.aud === firebaseConfig.projectId &&
    typeof claims.email === 'string' &&
    normalizeEmail(claims.email) === normalizeEmail(email) &&
    (legacy || expired);
  return ok ? { verified: claims.email_verified === true } : null;
}

/** verified-only check (kept for callers/tests that need a strict answer) */
export function proofValid(claims: Record<string, unknown> | null, email: string, createdAt: number): boolean {
  return proofStatus(claims, email, createdAt)?.verified === true;
}

export async function lookupEmail(address: string): Promise<DirectoryHit[]> {
  if (!firebaseConfigured()) return [];
  const email = normalizeEmail(address);
  const pool = new SimplePool();
  try {
    const events = await pool.querySync([...RELAYS], { kinds: [KIND_APP_DATA], '#d': [emailTag(email)] }, { maxWait: LOOKUP_WAIT_MS });
    const keys = await googleKeys();
    const hits = new Map<string, RankedHit>();
    for (const ev of events) {
      try {
        const c = JSON.parse(ev.content) as { v?: number; peer?: string; name?: string; proof?: string };
        if (c.v !== 1 || !c.peer || !isPeerId(c.peer) || typeof c.proof !== 'string') continue;
        const claims = verifyRs256(c.proof, keys);
        const st = proofStatus(claims, email, ev.created_at);
        if (!st) continue;
        const iat = typeof claims?.iat === 'number' ? claims.iat : 0;
        // one peer may appear on several relays with different versions — keep its newest proof
        const prev = hits.get(c.peer);
        if (prev && (prev.iat > iat || (prev.verified && !st.verified))) continue;
        hits.set(c.peer, { peerId: c.peer, name: (c.name ?? email).slice(0, 64), email, verified: st.verified, iat });
      } catch {
        /* malformed listing — ignore */
      }
    }
    return pickCurrent([...hits.values()]);
  } finally {
    pool.close([...RELAYS]);
  }
}

/** Unverified read of a JWT's payload (only used on our OWN token to learn exp / email_verified). */
export function peekClaims(token: string): { exp: number; iat: number; email_verified?: boolean } | null {
  try {
    const p = token.split('.')[1] ?? '';
    const json = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((p.length + 3) % 4))) as Record<string, unknown>;
    if (typeof json.exp !== 'number' || typeof json.iat !== 'number') return null;
    return { exp: json.exp, iat: json.iat, email_verified: json.email_verified === true };
  } catch {
    return null;
  }
}

/** Seconds until `token` may be published (0 = now), or null if it is too old to publish at all. */
export function publishableIn(token: string, nowS = Math.floor(Date.now() / 1000)): number | null {
  const c = peekClaims(token);
  if (!c) return null;
  if (nowS > c.exp + EXPIRED_PROOF_WINDOW_S - 300) return null;
  return Math.max(0, c.exp + SKEW_S - nowS);
}

/**
 * Publish our listing. `idToken` MUST already be expired (see publishableIn) — this refuses live
 * tokens so a bearer credential can never be posted to public relays by mistake.
 */
export async function publishListing(secretHex: string, peerId: string, name: string, email: string, idToken: string): Promise<boolean> {
  if (publishableIn(idToken) !== 0) return false;
  const sk = hkdf(sha256, hexToBytes(secretHex), undefined, utf8ToBytes('echat/v1/nostr-directory'), 32);
  const ev = finalizeEvent(
    {
      kind: KIND_APP_DATA,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['d', emailTag(email)]],
      content: JSON.stringify({ v: 1, peer: peerId, name, proof: idToken }),
    },
    sk,
  );
  const pool = new SimplePool();
  try {
    const r = await Promise.allSettled(pool.publish([...RELAYS], ev));
    return r.some((x) => x.status === 'fulfilled');
  } finally {
    pool.close([...RELAYS]);
  }
}
