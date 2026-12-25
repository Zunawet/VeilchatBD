import { router, type Href } from 'expo-router';

import { useSettings, type AppMode } from '@/store/settings';

/** Chat list of the interface the user picked (Settings → Switch to Veilgram / Veilchat). */
export function chatsHome(): '/chats' | '/wegram/chats' {
  return useSettings.getState().appMode === 'wegram' ? '/wegram/chats' : '/chats';
}

/** A conversation in the current interface. */
export function chatHref(id: string): Href {
  return useSettings.getState().appMode === 'wegram' ? { pathname: '/wg/chat/[id]', params: { id } } : { pathname: '/chat/[id]', params: { id } };
}

let switching = 0;

/**
 * Settings row tap: a short branded hand-over screen, then the other interface's chat list.
 * Guarded: double taps / a tap during the hand-over are ignored (they used to stack two switch
 * screens, so Back led into the old interface).
 */
export function switchTo(mode: AppMode) {
  const now = Date.now();
  if (now - switching < 2500) return;
  switching = now;
  router.replace({ pathname: '/switch', params: { to: mode } });
}

/** called by the hand-over screen once the target interface is shown */
export function switchDone() {
  switching = 0;
}
