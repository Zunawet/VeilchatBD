import { useEffect } from 'react';
import { AppState } from 'react-native';

import { backupNow, backupSignature } from '@/backup/manager';
import { useChats } from '@/store/chats';
import { useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';
import { useWegram } from '@/wegram/store';

/** first backup after start (also re-publishes the relay copy so relays keep it) */
const START_DELAY_MS = 15_000;
/** after a change, wait this long for more changes before uploading */
const DEBOUNCE_MS = 2 * 60_000;

/** Keeps the cloud + relay backups current while signed in. Mounted once in the root layout. */
export function useBackupScheduler() {
  // keyed on the account itself: switching accounts drops the old account's pending upload
  const key = useIdentity((s) => s.identity?.publicKey);
  const signedIn = useSettings((s) => s.signedIn);
  const active = key && signedIn ? key : '';

  useEffect(() => {
    if (!active) return;
    let saved = '';
    let timer: ReturnType<typeof setTimeout> | null = null;
    const run = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      saved = backupSignature();
      void backupNow();
    };
    const onChange = () => {
      if (!timer && backupSignature() !== saved) timer = setTimeout(run, DEBOUNCE_MS);
    };
    const start = setTimeout(run, START_DELAY_MS);
    const offChats = useChats.subscribe(onChange);
    const offIdentity = useIdentity.subscribe(onChange);
    const offWegram = useWegram.subscribe((n, p) => {
      if (n.saved !== p.saved || n.pinned !== p.pinned || n.archived !== p.archived) onChange();
    });
    // leaving the app: save pending changes right away (Android may kill us later)
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && backupSignature() !== saved) run();
    });
    return () => {
      clearTimeout(start);
      if (timer) clearTimeout(timer);
      offChats();
      offIdentity();
      offWegram();
      sub.remove();
    };
  }, [active]);
}
