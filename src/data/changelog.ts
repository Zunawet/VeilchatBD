/**
 * Release notes shown by the update pop-up (newest first). Add an entry for every release — the pop-up
 * appears once per new version on every phone, with these notes and the Terms & Conditions.
 */
export type Release = { version: string; date: string; title: string; items: string[] };

export const CHANGELOG: Release[] = [
  {
    version: '1.7.1',
    date: '2026-11-26',
    title: 'Animations on every phone',
    items: [
      'Animations now play on every phone, including emulators and phones with Android’s animations turned off — screens, lists, badges and the splash.',
      'New: Settings → Animations (Veilchat) or Appearance → Animations (Veilgram) to turn them off if you prefer a still interface.',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-11-26',
    title: 'Multiple accounts',
    items: [
      'Add up to 5 accounts and switch between them instantly — Settings → Account (Veilchat) or Settings → Accounts (Veilgram).',
      'Log in to an account once and it stays one tap away. Long-press or ⋯ to log out of it or remove it from this phone.',
      'Only the open account is connected. The others are checked quietly every few minutes and show how many new messages are waiting.',
      'Switching catches up everything you missed in that account. Other accounts don’t ring or notify.',
      'A “new messages for …” hint on the chat list and a dot on Profile / Settings when another account has news.',
      'A cleaner Settings screen with grouped cards, and the Switch Account button on your profile.',
      'Many more calm animations: soft hand-over when switching, smooth badges, sliding hints and lists.',
      'In-app updates: when a new version is out, tap Update and Veilchat downloads and installs it (Android asks once to confirm). Settings → Check for Updates.',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-11-26',
    title: 'Voice and video calls',
    items: [
      'Voice and video calls — end-to-end encrypted, straight from phone to phone.',
      'Group calls with up to 4 people (start one from a group).',
      'Calls ring even when the app is closed (Settings → Calls → Always ring). A small permanent notification shows while it’s on.',
      'In a call: mute, speaker, camera on/off, front/back camera, a call timer — and minimise it to keep chatting.',
      'Call history in the Calls tab, and missed calls show up in the chat.',
      'This “What’s new” screen after every update, with the Terms & Conditions to accept.',
    ],
  },
  {
    version: '1.5.2',
    date: '2026-11-25',
    title: 'Search fix',
    items: ['Searching a friend by email shows each person once.'],
  },
  {
    version: '1.5.1',
    date: '2026-11-25',
    title: 'Privacy fix',
    items: ['The email directory no longer publishes sign-in tokens.'],
  },
  {
    version: '1.5.0',
    date: '2026-11-24',
    title: 'Veilchat',
    items: ['We-chat is now Veilchat, and We-gram is now Veilgram.'],
  },
];

/** -1 / 0 / 1 for dotted numeric versions */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/**
 * Notes to show when updating from `accepted` to `current`: every release in between (max 3), or just
 * the current one on a first install / first run of the pop-up.
 */
export function notesFor(current: string, accepted: string): Release[] {
  const upTo = CHANGELOG.filter((r) => compareVersions(r.version, current) <= 0);
  if (!accepted) return upTo.slice(0, 1);
  return upTo.filter((r) => compareVersions(r.version, accepted) > 0).slice(0, 3);
}
