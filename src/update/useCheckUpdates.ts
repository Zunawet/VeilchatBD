/** Shared "Check for updates" action + status text for Settings / About. */
import { useState } from 'react';

import { notice } from '@/utils/notice';
import { checkForUpdate, CURRENT_VERSION, showUpdate, useUpdater } from '@/update/updater';

export function useCheckUpdates() {
  const latest = useUpdater((s) => s.latest);
  const phase = useUpdater((s) => s.phase);
  const progress = useUpdater((s) => s.progress);
  const [last, setLast] = useState<'none' | 'offline' | null>(null);

  const status =
    phase === 'checking'
      ? 'Checking…'
      : phase === 'downloading'
        ? progress >= 0
          ? `Downloading ${Math.round(progress * 100)}%`
          : 'Downloading…'
        : latest
          ? `${latest.version} available`
          : last === 'none'
            ? 'Up to date'
            : last === 'offline'
              ? 'Offline'
              : `v${CURRENT_VERSION}`;

  const run = async () => {
    if (latest) {
      showUpdate();
      return;
    }
    const r = await checkForUpdate({ manual: true });
    setLast(r === 'update' ? null : r);
    if (r === 'none') notice('You’re up to date', `Veilchat ${CURRENT_VERSION} is the newest version.`);
    else if (r === 'offline') notice('Couldn’t check for updates', 'Check your internet connection and try again.');
  };

  return { status, run, available: !!latest, busy: phase === 'checking' };
}
