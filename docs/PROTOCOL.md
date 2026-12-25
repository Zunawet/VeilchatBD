# E-Chat P2P protocol (v1)

No owned server. Messages travel as end-to-end-encrypted envelopes over public Nostr relays
(`src/p2p/relays.ts`). Verified end-to-end by `~/design/e2e_two_users.py` (two isolated browsers).

## Identity
* Ed25519 keypair generated on device (`expo-crypto` CSPRNG); secret in SecureStore (web preview: localStorage).
* **Peer ID** = Ed25519 public key (64 hex). Short form `abcd1234…ef56`.
* X25519 encryption keys are derived from the Ed25519 keys (birational map).

## Envelope (`src/p2p/crypto.ts`)
```
outer = ephPub ‖ nonce24 ‖ XChaCha20-Poly1305(k_seal, inner)     k_seal = HKDF(X25519(eph, R), ephPub‖R, "echat/v1/seal")
inner = {f: senderPeerId, n, c = XChaCha20-Poly1305(k_box, payload)}  k_box = HKDF(X25519(S, R), sort(S,R), "echat/v1/box")
```
* Outer sealed box hides the sender from relays; the inner static-DH box authenticates the sender.
* **Choice:** authenticated sealed boxes (libsodium-style construction on audited `@noble/*`).
  Double Ratchet (forward secrecy) is NOT implemented yet — documented trade-off.

## Transport (`src/p2p/transport.ts`)
* Each envelope is a Nostr event signed by a **fresh throwaway key** (unlinkable), tagged
  `p = sha256("echat/v1/inbox" ‖ recipientPeerId)`.
* kind **1059** (stored, NIP-40 expiry 30 d) → messages, receipts, hello. Relays store them = **offline queue**,
  already encrypted to the recipient's key.
* kind **21059** (ephemeral) → typing, presence pings.
* Local **outbox** (AsyncStorage) holds sealed events until ≥1 relay accepts; retried every 10 s;
  status `failed` after 3 rejected rounds (tap the bubble to retry).

## Payloads (`src/p2p/protocol.ts`, strictly validated)
| t | purpose |
|---|---|
| `msg` | `{id, ts, text, p:{name, email?, phone?}}` (`phone` = legacy ≤ 1.0.0) |
| `rcpt` | `{ids[], s: delivered \| read}` |
| `hello` | friend added → recipient gets a chat with your name |
| `typing` | `{on, at?}` (ephemeral, auto-clears after 6 s). `at` = sender ms clock: receivers drop signals older than the last applied one, and a `typing:on` older than the newest message from that sender (relays don't preserve order) |
| `ping` | presence (ephemeral, every 60 s while foreground) |
| `group` | `{g, name, admin, members[{id,name}], v}` — admin → every member (and removed members) |
| `gmsg` | `{g, id, ts, text, p}` — group message |
| `grcpt` | `{g, ids[], s}` — per-member receipt back to the sender |
| `gleave` | `{g}` — member left |
| `typing` | `{on, g?, at?}` — `g` set for group typing |

Status flow (monotonic): `sending → sent (relay ack) → delivered (recipient rcpt) → read (recipient opened chat)`.

## Groups (since 1.2.0)
No group key and no server: every group payload is **fanned out by the sender as one sealed box per member**
(same envelope as 1:1, so relays can't tell a group message from a direct one). Max **50 members** incl. the admin.
- `g` = 16 random bytes (hex). The creator is admin; only the current admin's `group` updates are accepted, and
  only with a higher `v` (stale / replayed states are ignored). Removed members receive the new state and see
  the group as read-only.
- `gmsg` / `typing{g}` / `grcpt` are accepted only from current members. Messages that arrive before their
  group's state (relays don't preserve order) are buffered (≤ 200) and replayed when the state arrives.
- Status for your own group message = minimum over the other members: delivered when all delivered, read
  when all read.
- `gleave`: the member is dropped everywhere; if the admin leaves, the remaining member with the lowest
  peer id becomes admin (deterministic on every device).
Tests: `tests/groups.test.ts`; real-relay E2E: `design/e2e_groups.py` (create, message both ways, read
receipts, rename, leave — 9/9).

## App lock (since 1.2.0)
4-digit PIN stored as salted SHA-256 (`src/auth/lockHash.ts`), 5 tries then 30 s lockout; Face / Fingerprint via
the OS biometric prompt (`expo-local-authentication`, no biometric data reaches the app). Checked on cold
start, and per chat for **Protected Chat** (once per session).

## Friend adding
1. **Invite link** `echat://add/<peerId>?n=<name>` — web build: `https://<site>/add/<peerId>?n=<name>` (or paste the link / peer ID into Add Friend). Opened before sign-in, it is kept and applied right after login.
2. **Email** (`src/p2p/directory.ts`): NIP-78 listing `d = echat/v1/email/sha256("echat/v1/email|" + lower(email))` →
   `{peer, name, proof}` where `proof` is a Google-signed **Firebase ID token**, verified client-side
   (RS256, `src/p2p/jwt.ts`) for our project with matching `email` (Firebase allows one account per
   address, so the token proves the lister owns that account). `email_verified` (Google accounts, or
   password accounts after opening the emailed link) is shown: unverified hits are labelled
   "Unverified", and if any verified listing exists for an address, unverified ones are dropped.
   Re-published on sign-in, on every app start and every 10 minutes (upgrades to verified). Exact full-address match only
   (prefix search would need a server). Known limitation: a leaked token could be replayed by another key
   inside its 1-hour window → both listings shown. Tests: `tests/directory.test.ts`.

## Sign-in (since 1.1.0)
Firebase Authentication — **Email/Password** (verification link, password reset) and **Google**
(native: Play services account picker → ID token → Firebase credential; web: popup). Phone/SMS sign-in was
dropped because Firebase SMS requires the paid Blaze plan. Firebase only vouches for the email; the
Ed25519/X25519 identity is generated on the device and messages never pass through Firebase.

## Not yet
WebRTC data-channel fast path (react-native-webrtc, signaling over kind 21059), media/voice/files, Double Ratchet.
