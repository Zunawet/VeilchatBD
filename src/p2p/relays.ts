/**
 * Public Nostr relays (no owned server). Verified reachable + accepting kind 1059 with
 * arbitrary inbox tags on 2026-11-26: nos.lol, relay.primal.net, nostr.mom, offchain.pub.
 * damus.io (HTTP 503) and nostr.band (timeout) were unreachable — excluded to keep launch console clean.
 */
export const RELAYS = [
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://nostr.mom',
  'wss://offchain.pub',
] as const;

/** Stored, end-to-end encrypted envelopes (messages, receipts, hello). Relays keep them → offline delivery. */
export const KIND_STORED = 1059;
/** Ephemeral envelopes (typing, presence pings). Relays forward but do not store. */
export const KIND_EPHEMERAL = 21059;
/** NIP-40 expiration for stored envelopes. */
export const STORED_TTL_S = 30 * 24 * 3600;
