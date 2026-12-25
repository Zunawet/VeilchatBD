import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { connectionState } from '@/p2p/engine';

const POLL_MS = 1000;
export type Connection = 'online' | 'connecting' | 'offline';

/** relay connection for the UI: polled once a second (cheap: reads the pool's status map), plus browser offline events */
export function useConnection(): Connection {
  const read = (): Connection => (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : connectionState());
  const [state, setState] = useState<Connection>(read);
  useEffect(() => {
    const tick = () => setState(read());
    const t = setInterval(tick, POLL_MS);
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    if (web) {
      window.addEventListener('online', tick);
      window.addEventListener('offline', tick);
    }
    return () => {
      clearInterval(t);
      if (web) {
        window.removeEventListener('online', tick);
        window.removeEventListener('offline', tick);
      }
    };
  }, []);
  return state;
}
