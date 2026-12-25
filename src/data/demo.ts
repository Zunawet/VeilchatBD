import { Platform } from 'react-native';

import { seedChats, seedConversation } from '@/data/seed';
import { useChats } from '@/store/chats';

/**
 * Figma comparison harness ONLY: `?demo=1` on the dev web build loads the Figma copy.
 * Demo rows are flagged `demo` and are never persisted, sent, or shown in release builds.
 */
export function maybeLoadDemo() {
  if (!__DEV__ || Platform.OS !== 'web' || typeof window === 'undefined') return;
  // QA harness: lets the Playwright scripts simulate live incoming messages (dev web build only)
  Object.assign(window, { __echatChats: useChats });
  if (!new URLSearchParams(window.location.search).has('demo')) return;
  useChats.getState().load(
    seedChats.map((c) => ({ ...c, demo: true })),
    { david: seedConversation },
  );
}
