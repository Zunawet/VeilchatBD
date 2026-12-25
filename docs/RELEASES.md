# Releasing a new version (and how the in-app updater works)

The app checks this repository's **latest release** through
`https://api.github.com/repos/Zunawet/VeilchatBD/releases/latest`
(see `src/update/updater.ts`, constant `UPDATE_REPO`).

## When phones see an update

Every phone shows **"Update available"** when all of these are true:

1. The release is a **normal release**. Drafts and *pre-releases* are ignored, so mark a test build as pre-release to hide it.
2. Its **tag is a higher version** than the installed app, e.g. `v1.8.0` when phones have 1.7.0.
3. It has an **`.apk` attached**. Name it `Veilchat-<version>.apk`; any `.apk` works, but debug builds are skipped.

The app checks about 10 seconds after it opens, then at most every 6 hours when it comes back to the front.
*Later* hides the notice for that version for a day. Settings → *Check for Updates* checks right away.

## What the user sees

*Update* downloads the APK inside the app with a progress bar, then opens Android's installer.
Android always asks for **one confirmation tap** ("Update"). Apps outside the Play Store can't skip it.
The first time, Android also asks to *allow installs from Veilchat*. Chats, accounts and settings are kept.

## The APK must

- be signed with the **same release key** as the installed app, or Android refuses it ("App not installed");
- have a **higher `versionCode`** (`app.json` → `expo.android.versionCode`) and the new `version`;
- have a matching entry at the top of `src/data/changelog.ts`, which is shown as "What's new" after the update.

If GitHub's anonymous API limit is reached (60 requests per hour per IP), the app falls back to reading the public release page.
