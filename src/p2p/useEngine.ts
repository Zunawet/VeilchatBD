import { useEffect } from 'react';
import { AppState } from 'react-native';

import { publishMyListing } from '@/auth/session';
import { initCalls } from '@/calls/manager';
import { keepEngineAlive, syncKeepAlive } from '@/calls/keepAlive';
import { setForeground, startEngine, stopEngine } from '@/p2p/engine';
import { loadSecret, useIdentity } from '@/store/identity';
import { useSettings } from '@/store/settings';

const LISTING_REFRESH_MS = 10 * 60 * 1000;

/** Runs the P2P engine whenever an identity exists; pauses presence/read receipts in background. */
export function useP2PEngine() {
  const identity = useIdentity((s) => s.identity);
  const signedIn = useSettings((s) => s.signedIn);
  const key = identity && signedIn ? identity.publicKey : undefined;

  useEffect(() => {
    if (!identity || !key) return;
    let cancelled = false;
    initCalls();
    void loadSecret().then((secret) => {
      if (!secret || cancelled) return;
      void startEngine(secret, { name: identity.displayName, phone: identity.phone || undefined, email: identity.email || undefined }, identity.createdAt);
      // keep the email listing fresh (and publish it once a verification link has been opened)
      void publishMyListing();
      // Calls → "Always ring": background service (Android)
      syncKeepAlive();
    });
    // re-check: upgrades the listing to "verified" soon after the emailed link is opened
    const timer = setInterval(() => void publishMyListing(), LISTING_REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
      // UI torn down (app swiped away) but still signed in with calls ringing in the background:
      // the foreground service keeps this JS alive — keep the engine connected too
      const still = useIdentity.getState().identity?.publicKey === key && useSettings.getState().signedIn;
      if (still && keepEngineAlive()) return;
      stopEngine();
      syncKeepAlive();
    };
    // restart only when the identity itself changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
}
