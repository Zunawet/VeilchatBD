import { router, type Href } from 'expo-router';

import { chatsHome } from '@/wegram/mode';

/** back when there is history (deep links / reloads have none), otherwise go to `fallback` */
export function goBack(fallback?: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback ?? chatsHome());
}
