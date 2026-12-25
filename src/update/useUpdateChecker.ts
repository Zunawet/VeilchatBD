/** Quiet update checks: ~10 s after the app is usable, then when it returns to the front (≥ 6 h apart). */
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSettings } from '@/store/settings';
import { checkForUpdate, cleanOldDownloads, CURRENT_VERSION } from '@/update/updater';

const FIRST_CHECK_MS = 10_000;

export function useUpdateChecker() {
  const accepted = useSettings((s) => s.acceptedVersion);
  const pathname = usePathname();
  const onSplash = pathname === '/' || pathname === '/loading';
  const ready = accepted === CURRENT_VERSION && !onSplash;

  useEffect(() => {
    cleanOldDownloads();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => void checkForUpdate(), FIRST_CHECK_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void checkForUpdate();
    });
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [ready]);
}
