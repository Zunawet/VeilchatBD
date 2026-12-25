/**
 * Shared calm motion kit (Veilchat + Veilgram). Everything here is driven by shared values + animated
 * styles — never Reanimated layout `entering`, which (a) flashes for a frame on some Android builds and
 * (b) breaks list measurement on web. Short (≤ 340 ms), ease-out, no loops, no bounce.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const EASE_IN_OUT = Easing.bezier(0.45, 0, 0.55, 1);
/** stagger step between siblings (ms) and the cap so long lists don't wait */
export const STEP = 45;
const MAX_STAGGER = 10;

/* ------------------------------------------------------------------ Rise: mount entrance */

type RiseProps = {
  /** sibling index → staggered delay */
  i?: number;
  delay?: number;
  /** start offset (px) */
  dy?: number;
  dx?: number;
  /** start scale (1 = none) */
  from?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  testID?: string;
};

/** Fade + small slide (and optional scale) on mount. Safe anywhere, including list cells. */
export function Rise({ i = 0, delay, dy = 10, dx = 0, from = 1, duration = 320, style, children, pointerEvents, testID }: RiseProps) {
  const p = useSharedValue(0);
  const wait = delay ?? Math.min(i, MAX_STAGGER) * STEP;
  useEffect(() => {
    p.set(withDelay(wait, withTiming(1, { duration, easing: EASE })));
  }, [p, wait, duration]);
  const a = useAnimatedStyle(() => {
    const k = 1 - p.value;
    return { opacity: p.value, transform: [{ translateX: k * dx }, { translateY: k * dy }, { scale: 1 - k * (1 - from) }] };
  });
  return (
    <Animated.View style={[style, a]} pointerEvents={pointerEvents} testID={testID}>
      {children}
    </Animated.View>
  );
}

/** Cross-fade when `k` changes (status text, counters, titles): the new content rises in softly. */
export function Swap({ k, children, style, dy = 4 }: { k: string | number; children?: ReactNode; style?: StyleProp<ViewStyle>; dy?: number }) {
  return (
    <Rise key={String(k)} dy={dy} duration={220} style={style}>
      {children}
    </Rise>
  );
}

/* ------------------------------------------------------------------ Presence: show / hide */

/** Keeps children mounted and animates in/out (scale + fade). Hidden → not touchable. */
export function Presence({ show, children, style, from = 0.6, dy = 0, duration = 200 }: { show: boolean; children?: ReactNode; style?: StyleProp<ViewStyle>; from?: number; dy?: number; duration?: number }) {
  const p = useSharedValue(show ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(show ? 1 : 0, { duration, easing: EASE }));
  }, [show, p, duration]);
  const a = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * dy }, { scale: from + (1 - from) * p.value }] }));
  return (
    <Animated.View style={[style, a]} pointerEvents={show ? 'box-none' : 'none'} aria-hidden={!show}>
      {children}
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ Collapse: height reveal */

/** Accordion body: animates height 0 ↔ content height plus a fade. */
export function Collapse({ open, children, duration = 260 }: { open: boolean; children?: ReactNode; duration?: number }) {
  const [h, setH] = useState(0);
  const p = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(open ? 1 : 0, { duration, easing: EASE_IN_OUT }));
  }, [open, p, duration]);
  const a = useAnimatedStyle(() => ({ height: h * p.value, opacity: p.value }));
  return (
    <Animated.View style={[{ overflow: 'hidden' }, a]} aria-hidden={!open}>
      <View style={{ position: 'absolute', left: 0, right: 0 }} onLayout={(e: LayoutChangeEvent) => setH(e.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

/** Chevron / plus rotation that follows a boolean. */
export function useTurn(on: boolean, deg = 90, duration = 220) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(on ? 1 : 0, { duration, easing: EASE }));
  }, [on, p, duration]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value * deg}deg` }] }));
}

/* ------------------------------------------------------------------ feedback */

/** Horizontal "no" shake — call `shake()` on a wrong PIN / failed login. */
export function useShake(px = 7) {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shake = () => {
    const d = 50;
    x.set(withSequence(withTiming(-px, { duration: d }), withTiming(px, { duration: d }), withTiming(-px * 0.6, { duration: d }), withTiming(px * 0.4, { duration: d }), withTiming(0, { duration: d })));
  };
  return { style, shake };
}

/** Small scale "tick" whenever `value` changes after the first render (badges, counters, checks). */
export function Bump({ value, children, style, to = 1.12 }: { value: unknown; children?: ReactNode; style?: StyleProp<ViewStyle>; to?: number }) {
  const s = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    s.set(withSequence(withTiming(to, { duration: 110, easing: EASE }), withTiming(1, { duration: 180, easing: EASE })));
  }, [value, s, to]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** Progress bar fill that eases to `value` (0…1). */
export function useProgress(value: number, duration = 420) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(Math.max(0, Math.min(1, value)), { duration, easing: EASE }));
  }, [value, p, duration]);
  return useAnimatedStyle(() => ({ width: `${interpolate(p.value, [0, 1], [0, 100])}%` }));
}
