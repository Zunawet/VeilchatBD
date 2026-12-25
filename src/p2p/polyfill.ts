/**
 * Hermes has no WebCrypto. noble/* and nostr-tools draw randomness from
 * globalThis.crypto.getRandomValues — back it with expo-crypto's CSPRNG.
 * Must be imported before any p2p module.
 */
import { getRandomValues } from 'expo-crypto';

const g = globalThis as { crypto?: { getRandomValues?: unknown } };
if (!g.crypto || typeof g.crypto.getRandomValues !== 'function') {
  Object.defineProperty(globalThis, 'crypto', { value: { ...(g.crypto ?? {}), getRandomValues }, configurable: true });
}
