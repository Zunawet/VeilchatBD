# Firebase sign-in — project `your-firebase-project` (package `com.echat.p2p`)

Sign-in = **Email/Password + Google** (since app 1.1.0). Phone/SMS sign-in is not used: Firebase only sends
SMS on the paid Blaze plan (`BILLING_NOT_ENABLED`).

## Status (verified 2026-11-26 against the live project)
| Item | State |
|---|---|
| Email/Password | **enabled** — live sign-up / sign-in / wrong-password / delete probes OK; full web flow tested un-mocked |
| Google | **enabled** — web client `…bspaphgna9omkpj76hr125usggtriknk` (type 3, in `.env`) |
| Android OAuth client | **present** — `…rcklg1mk88gtikq0153b1aq0lr6ev51l`, `com.echat.p2p`, SHA-1 `7e0678…0b55` = release key (APK 1.1.1 signed with it) |
| Phone | enabled in console but **unused** (SMS needs Blaze) |
| Authorized domains | localhost, your-firebase-project.firebaseapp.com, your-firebase-project.web.app — **preview domain missing** (step 3) |

## Required in the Firebase console (only you can do these)
1. ~~Enable Email/Password~~ ✅ done — — Authentication → Sign-in method → *Add new provider* → **Email/Password** → Enable
   (leave "Email link (passwordless)" off) → Save.
2. ~~Android OAuth client~~ ✅ done (kept for reference) — — Project settings → Your apps → Android `com.echat.p2p` →
   make sure both fingerprints are listed (add them if not):
   ```
   SHA-1   7E:06:78:38:2C:40:57:0C:1A:D9:34:BC:8D:9A:AB:E1:A3:A3:0B:55
   SHA-256 YOUR:RELEASE:KEY:SHA256
   ```
   then **download `google-services.json` again** and send it. It must contain an `oauth_client` entry with
   `"client_type": 1` and `"certificate_hash": "7e0678382c40570c1ad934bc8d9aabe1a3a30b55"`. Without it, the
   Google button on Android shows "Google sign-in is not set up for this app yet" (Google `DEVELOPER_ERROR`).
3. *(web preview / GitHub Pages only)* Authentication → Settings → **Authorized domains** → add
   `8081-ie2rixgvsar1si81cwog2.e2b.app` (and later `<you>.github.io`) — needed for the Google popup on web.
   Email/password works on web without this.
4. *(optional)* Authentication → Templates → customise the verification / password-reset emails
   (sender name "Veilchat").
