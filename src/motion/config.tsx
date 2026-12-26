/**
 * App-wide animation switch.
 *
 * Reanimated freezes every animation when Android's "transition animation scale" is 0 — the case on most
 * online emulators, with "Remove animations", and on some battery savers. Veilchat's motion is short and
 * calm, so it follows its own setting instead (Settings → Animations, on by default).
 */
import { ReduceMotion, ReducedMotionConfig, useReducedMotion } from 'react-native-reanimated';

import { useSettings } from '@/store/settings';

/** true when the user turned Veilchat's animations off */
export const useReduceMotion = () => !useSettings((s) => s.animations);

/** the phone's own animations are off (so native screen transitions won't play) */
export const useSystemMotionOff = useReducedMotion;

/** Mount once, before anything that animates. */
export function MotionConfig() {
  const on = useSettings((s) => s.animations);
  return <ReducedMotionConfig mode={on ? ReduceMotion.Never : ReduceMotion.Always} />;
}
