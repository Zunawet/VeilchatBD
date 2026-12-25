import { useState } from 'react';

/**
 * Counter that bumps every time `visible` turns true. Use it as a `key` for sheet content so the
 * content stays mounted (and visible) while the sheet slides out, yet starts fresh on every open.
 */
export function useOpenSession(visible: boolean): number {
  const [session, setSession] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setSession((n) => n + 1);
  }
  return session;
}
