# Chat backup & restore

Friends, groups, the chat identity (peer id + keys) and message history are backed up to the user's
account, so they come back after **logout, clearing data, uninstall/reinstall or a new phone**.

| | Firebase cloud (primary) | Chat servers / Nostr relays (fallback) |
|---|---|---|
| Where | Firestore `backups/{uid}` + `backups/{uid}/chunks/cNNN` | kind 30078 event, `d = echat/v1/backup/<sha256(uid)>` on all `RELAYS` |
| Size | everything (≤ ~6 MB compressed, 8 × 800 k chunks) | one event ≤ 58 000 chars → photo dropped first, then oldest messages (≈1 500 typical messages fit) |
| Encryption | deflate + XChaCha20-Poly1305, random key stored next to the data — protected by Firestore rules | deflate + XChaCha20-Poly1305 with a key from **scrypt(login password)** — end-to-end, the relays see random bytes |
| Restore needs | just logging in | the login password (email accounts, automatic) or a **backup password** (Google sign-in / changed password) |

When it runs: 15 s after the app opens, 2 min after any change, when the app goes to the background,
before logout, and on **More → Chat Backup → Back Up Now**.

Restore: on login with an account that isn't the one on this device, the **Restore Chats** screen
checks the cloud, then the relays. Found → "Welcome back" → chats. Encrypted copy but no key →
asks for the password (or "Skip and start fresh"). Nothing → fresh identity.

## Turn on the Firebase cloud backup (project `your-firebase-project`) — recommended

Until this is done the app shows "Not available yet" on the Firebase card and uses only the relays.

1. https://console.firebase.google.com/project/your-firebase-project/firestore → **Create database**
   → *Standard edition*, location near your users (e.g. `asia-south1`) → **Production mode**.
2. **Rules** tab → replace with the following and **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /backups/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

No app update is needed — the next backup (or Back Up Now) starts writing to Firestore.

## Code
- `src/backup/codec.ts` — compress + encrypt; `format.ts` — snapshot type + trimming (pure, unit-tested);
  `snapshot.ts` — take/apply; `cloud.ts` — Firestore REST; `relay.ts` — Nostr; `manager.ts` — policy + status store.
- `src/hooks/useBackupScheduler.ts`, `src/app/backup.tsx`, `src/app/restore.tsx`, `src/auth/session.ts`.
- Tests: `tests/backup.test.ts` (20 checks incl. live relays), `~/design/e2e_backup.py` (17 checks, full reinstall flow).
