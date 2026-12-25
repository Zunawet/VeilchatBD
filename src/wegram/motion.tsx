/**
 * Veilgram motion kit — Telegram-style micro-animations: quick (≤ 320 ms), ease-out, purposeful.
 * No looping decoration except the typing indicator (it *is* the information). Reanimated honours the
 * system "reduce motion" setting for all of these.
 */
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeInDown, Keyframe, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const OUT = Easing.out(Easing.cubic);

/* ------------------------------------------------------------------ entering presets */

/** section / list reveal: fade + small rise, staggered by index */
export const rise = (i = 0, base = 0) => FadeInDown.delay(base + i * 45).duration(300).easing(EASE_OUT).withInitialValues({ opacity: 0, transform: [{ translateY: 12 }] });

/** fade only, staggered (menu items) */
export const fadeStagger = (i = 0, base = 0) => FadeIn.delay(base + i * 28).duration(180);

/** context menus / peek card: grow from slightly smaller, rising toward the finger */
export const POP_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }, { translateY: 14 }] },
  100: { opacity: 1, transform: [{ scale: 1 }, { translateY: 0 }], easing: OUT },
}).duration(240);

/** hand-over screen: the paper-plane disc glides in */
export const GLIDE_IN = new Keyframe({
  0: { opacity: 0, transform: [{ translateX: -26 }, { translateY: 18 }, { rotate: '-12deg' }, { scale: 0.86 }] },
  100: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scale: 1 }], easing: EASE_OUT },
}).duration(560);

/** send button: turns in from the mic */
export const SEND_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.4 }, { rotate: '-60deg' }] },
  100: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }], easing: OUT },
}).duration(200);

/* ------------------------------------------------------------------ pop on change */

/**
 * Small scale "pop" when `value` grows for the same `key` (rows are recycled by the list, so a
 * different key — another chat in this view — never pops).
 */
export function usePop(key: string, value: number) {
  const s = useSharedValue(1);
  const prev = useRef({ key, value });
  useEffect(() => {
    const p = prev.current;
    if (p.key === key && value > p.value) s.set(withSequence(withTiming(1.24, { duration: 110, easing: OUT }), withTiming(1, { duration: 240, easing: OUT })));
    prev.current = { key, value };
  }, [key, value, s]);
  return useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
}

/** tab icon: dips and settles when it becomes selected */
export function useFocusPop(focused: boolean) {
  const s = useSharedValue(1);
  const was = useRef(focused);
  useEffect(() => {
    if (focused && !was.current) s.set(withSequence(withTiming(0.8, { duration: 90, easing: OUT }), withTiming(1.08, { duration: 150, easing: OUT }), withTiming(1, { duration: 140, easing: OUT })));
    was.current = focused;
  }, [focused, s]);
  return useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
}

/* ------------------------------------------------------------------ sliding selection indicator */

/** underline / thumb that slides between measured items (folder tabs, segmented controls) */
export function useSlider(index: number, inset = 0) {
  const [layouts, setLayouts] = useState<{ x: number; w: number }[]>([]);
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    const l = layouts[index];
    if (!l) return;
    const tx = l.x + inset;
    const tw = Math.max(0, l.w - inset * 2);
    if (!placed.current) {
      x.set(tx);
      w.set(tw);
      placed.current = true;
    } else {
      x.set(withTiming(tx, { duration: 260, easing: EASE_OUT }));
      w.set(withTiming(tw, { duration: 260, easing: EASE_OUT }));
    }
  }, [index, layouts, inset, x, w]);
  const onLayout = (i: number) => (e: LayoutChangeEvent) => {
    const { x: lx, width } = e.nativeEvent.layout;
    setLayouts((prev) => {
      if (prev[i] && prev[i].x === lx && prev[i].w === width) return prev;
      const next = [...prev];
      next[i] = { x: lx, w: width };
      return next;
    });
  };
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: w.value, opacity: w.value > 0 ? 1 : 0 }));
  return { onLayout, style };
}

/* ------------------------------------------------------------------ typing indicator */

function Dot({ i, color, size }: { i: number; color: string; size: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(i * 150, withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 300 }), withTiming(0, { duration: 150 })), -1)));
    return () => cancelAnimation(v);
  }, [v, i]);
  const style = useAnimatedStyle(() => ({ opacity: 0.3 + 0.7 * v.value, transform: [{ translateY: -size * 0.45 * v.value }] }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

/** "typing" + three bouncing dots (chat list preview, conversation header) */
export function TypingLabel({ color, label = 'typing', textStyle, dot = 4 }: { color: string; label?: string; textStyle?: StyleProp<TextStyle>; dot?: number }) {
  return (
    <View style={styles.typing} accessibilityLabel={label}>
      <Text numberOfLines={1} style={[textStyle, { color }]}>{label}</Text>
      <View style={[styles.dots, { gap: dot * 0.6, paddingBottom: dot * 0.5 }]}>
        {[0, 1, 2].map((i) => (
          <Dot key={i} i={i} color={color} size={dot} />
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ theme switch */

/**
 * Smooth Day ↔ Night: a sheet in the *previous* background colour covers the instantly re-themed
 * screen and fades away, so the change reads as a quick cross-fade instead of a hard flash.
 */
export function useThemeFade() {
  const [veil, setVeil] = useState<{ color: string; n: number } | null>(null);
  const start = (color: string) => setVeil((v) => ({ color, n: (v?.n ?? 0) + 1 }));
  const node = veil ? <Veil key={veil.n} color={veil.color} onDone={() => setVeil((v) => (v?.n === veil.n ? null : v))} /> : null;
  return { start, node };
}

function Veil({ color, onDone }: { color: string; onDone: () => void }) {
  const o = useSharedValue(1);
  useEffect(() => {
    o.set(withDelay(40, withTiming(0, { duration: 380, easing: OUT })));
    const t = setTimeout(onDone, 460);
    return () => clearTimeout(t);
  }, [o, onDone]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  typing: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  dots: { flexDirection: 'row', alignItems: 'flex-end' },
  veil: { zIndex: 100 },
});
