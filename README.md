# Veilchat

> **Experimental.** Veilchat is a personal project, built and tested by one person. Expect rough edges.

Veilchat is a peer-to-peer, end-to-end encrypted messenger for Android, made in Bangladesh by **Zunawet**.
Messages travel encrypted between phones over public Nostr relays, so there's no Veilchat server reading your chats.

It has two looks, and you can switch between them any time:

- **Veilchat**: a clean, Messenger-style interface.
- **Veilgram**: a Telegram-style interface (Settings → *Switch to Veilgram*).

## Features

- 1:1 and group chats, end-to-end encrypted
- Voice and video calls, 1:1 and groups of up to 4, peer to peer
- **Multiple accounts** (1.7.0): up to 5 accounts on one phone, switch instantly, unread counts for the others
- **In-app updates**: new GitHub releases show an update notice; one tap downloads and installs
- Backups of friends, groups and messages (Firebase first, relays as fallback)
- Online status, typing, read receipts, PIN / fingerprint lock, dark mode

## Download

Get the latest APK from **[Releases](https://github.com/Zunawet/VeilchatBD/releases/latest)**.
After that, the app tells you when a new version is out.

## Screenshots

| Settings · Account | Switching | Veilgram Settings | Update notice |
|---|---|---|---|
| ![](screenshots/v1.7.0/light/02-more-accounts.png) | ![](screenshots/v1.7.0/light/07-switching-cover.png) | ![](screenshots/v1.7.0/light/21-wg-settings.png) | ![](screenshots/v1.7.0/update/01-notice.png) |
| ![](screenshots/v1.7.0/dark/02-more-accounts.png) | ![](screenshots/v1.7.0/dark/06-profile-switch-sheet.png) | ![](screenshots/v1.7.0/dark/21-wg-settings.png) | ![](screenshots/v1.7.0/dark/11-add-account-login.png) |

More in [`screenshots/`](screenshots). Older versions are in the release assets.

## Building it yourself

The repository contains **no secrets**. To build, you need your own:

1. **Firebase project**: copy `.env.example` to `.env` and fill it in, then add your `google-services.json` (see [docs/SETUP-FIREBASE.md](docs/SETUP-FIREBASE.md)).
2. **Signing key**: your own keystore. A build signed with a different key can't update the official app.

```bash
npm ci
npx expo start            # web / dev
npx expo prebuild -p android && cd android && ./gradlew assembleRelease
```

How new versions reach phones is explained in [docs/RELEASES.md](docs/RELEASES.md).

## License

[MIT](LICENSE) © 2026 Zunawet
