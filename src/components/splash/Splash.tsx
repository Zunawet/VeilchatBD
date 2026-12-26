import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/motion/config';
import Svg, { Path } from 'react-native-svg';

import { BACK_COLORS, BACK_VISIBLE, BackBubble, FRONT_BODY, FrontBubble, MARK } from '@/components/splash/LogoMark';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { splash as S } from '@/theme/splash';

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const D = S.dots;

/** fade in + small rise, once */
function Rise({ delay = 0, children }: { delay?: number; children: React.ReactNode }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withTiming(1, { duration: S.in, easing: ease })));
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: reduce ? 0 : (1 - p.value) * S.rise }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/* ------------------------------------------------------------------ typing dots */

/** one dot of a typing indicator: appears, does a single wave, then (optionally) fades */
function Dot({ i, size, color, appearAt, waveAt, outAt }: { i: number; size: number; color: string; appearAt: number; waveAt: number; outAt?: number }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(0);
  const y = useSharedValue(0);
  const o = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(appearAt + i * D.stagger, withTiming(1, { duration: D.appear, easing: ease })));
    if (!reduce) y.set(withDelay(waveAt + i * D.waveStagger, withSequence(withTiming(-D.lift, { duration: D.wave / 2, easing: ease }), withTiming(0, { duration: D.wave / 2, easing: ease }))));
    if (outAt !== undefined) o.set(withDelay(outAt, withTiming(1, { duration: S.out })));
  }, [p, y, o, i, appearAt, waveAt, outAt, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: p.value * (1 - o.value), transform: [{ translateY: y.value }, { scale: 0.4 + 0.6 * p.value }] }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

function Dots({ size, gap, color, appearAt, waveAt, outAt }: { size: number; gap: number; color: string; appearAt: number; waveAt: number; outAt?: number }) {
  return (
    <View style={[styles.dots, { gap }]}>
      {[0, 1, 2].map((i) => (
        <Dot key={i} i={i} size={size} color={color} appearAt={appearAt} waveAt={waveAt} outAt={outAt} />
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ 1 · logo */

const TICK = 22;

/** a white check drawn left → right on the back bubble ("delivered") */
function Tick() {
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withDelay(S.tick.at, withTiming(1, { duration: S.tick.draw, easing: ease })));
  }, [w]);
  const style = useAnimatedStyle(() => ({ width: TICK * w.value }));
  return (
    <Animated.View style={[styles.tick, style]}>
      <Svg width={TICK} height={TICK} viewBox="0 0 22 22">
        <Path d="M4 11.5 L9 16.5 L18.5 6" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/** The mark (already on screen from the native splash): someone types in the front bubble, the back
 *  bubble ticks "delivered", the mark lifts and the name is typed out under it. */
export function LogoStage() {
  const reduce = useReduceMotion();
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.set(withDelay(S.liftAt, withTiming(1, { duration: S.move, easing: ease })));
  }, [lift]);
  const markStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -S.lift * lift.value }] }));
  const name = 'Veilchat';
  const typedAt = S.type.at + name.length * S.type.perLetter;
  return (
    <View style={styles.center}>
      <Animated.View style={[styles.mark, markStyle]}>
        <BackBubble />
        <Tick />
        <FrontBubble />
        <View style={styles.markDots}>
          <Dots size={D.size} gap={D.gap} color="#FFFFFF" appearAt={D.start} waveAt={D.waveAt} outAt={D.outAt} />
        </View>
      </Animated.View>
      <View style={styles.below}>
        <Typewriter text={name} at={reduce ? 0 : S.type.at} />
        <Rise delay={reduce ? 0 : typedAt + 80}>
          <Text variant="16/regular" color="textMeta" align="center" style={styles.slogan}>
            Stay connected, stay chatting
          </Text>
        </Rise>
      </View>
    </View>
  );
}

/** text typed one letter at a time behind a caret; the full word reserves its space so nothing shifts */
function Typewriter({ text, at }: { text: string; at: number }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  const caret = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    let i = 0;
    let iv: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      caret.set(1);
      iv = setInterval(() => {
        i += 1;
        setN(i);
        if (i >= text.length) {
          clearInterval(iv);
          // two calm blinks, then the caret leaves
          caret.set(withSequence(withTiming(0, { duration: S.caret.blink }), withTiming(1, { duration: S.caret.blink }), withTiming(0, { duration: S.caret.blink })));
        }
      }, S.type.perLetter);
    }, at);
    return () => {
      clearTimeout(start);
      if (iv) clearInterval(iv);
    };
  }, [text, at, reduce, caret]);
  const caretStyle = useAnimatedStyle(() => ({ opacity: caret.value }));
  return (
    <View style={styles.typeBox} accessible accessibilityRole="header" accessibilityLabel={text}>
      {/* reserves the finished word + caret, so the line never re-wraps or shifts while typing */}
      <View style={[styles.row, styles.hidden]}>
        <Text variant="30/bold" color="textBrand" numberOfLines={1}>
          {text}
        </Text>
        <View style={styles.caretSpace} />
      </View>
      <View style={styles.typed}>
        <Text variant="30/bold" color="textBrand" numberOfLines={1}>
          {text.slice(0, n)}
        </Text>
        <Animated.View style={[styles.caret, { backgroundColor: colors.textBrand }, caretStyle]} />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ 2 · credit */

/** "Made by", then the name arrives as a chat message: the bubble grows from its tail, shows typing, then the text. */
export function CreditStage() {
  const B = S.bubble;
  const grow = useSharedValue(0);
  const text = useSharedValue(0);
  useEffect(() => {
    grow.set(withDelay(B.at, withTiming(1, { duration: B.grow, easing: ease })));
    text.set(withDelay(B.at + B.grow + B.typing, withTiming(1, { duration: S.in, easing: ease })));
  }, [grow, text, B]);
  const bubbleStyle = useAnimatedStyle(() => ({ opacity: grow.value, transform: [{ scale: B.from + (1 - B.from) * grow.value }] }));
  const textStyle = useAnimatedStyle(() => ({ opacity: text.value }));
  const dotsStyle = useAnimatedStyle(() => ({ opacity: 1 - text.value }));
  return (
    <View style={styles.center} accessible accessibilityLabel="Made by Zunawet">
      <Rise>
        <Text variant="14/regular" color="textMeta" align="center">
          Made by
        </Text>
      </Rise>
      <Animated.View style={[styles.bubble, bubbleStyle]}>
        <LinearGradient colors={BACK_COLORS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.bubbleFill]} />
        <Animated.View style={textStyle}>
          <Text variant="30/bold" color="onPrimary">
            Zunawet
          </Text>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.bubbleDots, dotsStyle]}>
          <Dots size={8} gap={7} color="#FFFFFF" appearAt={B.at + B.grow * 0.6} waveAt={B.at + B.grow + 120} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------ 3 · welcome */

/** "Welcome back", then the name is wiped in left → right */
export function WelcomeStage({ name }: { name?: string }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const w = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) w.set(withDelay(S.wipe.at, withTiming(1, { duration: S.wipe.dur, easing: ease })));
  }, [w, reduce]);
  const coverStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - w.value }] }));
  return (
    <View style={styles.center}>
      <Rise>
        <Text variant="16/regular" color="textMeta" align="center">
          {name ? 'Welcome back' : 'Welcome to'}
        </Text>
      </Rise>
      <View style={styles.wipe}>
        <Text variant="30/bold" color="textTitle" align="center" numberOfLines={1} accessibilityRole="header">
          {name ?? 'Veilchat'}
        </Text>
        <Animated.View pointerEvents="none" style={[styles.cover, { backgroundColor: colors.bg }, coverStyle]} />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ styles */

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  mark: { width: MARK.w, height: MARK.h },
  markDots: { position: 'absolute', left: FRONT_BODY.x, top: FRONT_BODY.y, width: FRONT_BODY.w, height: FRONT_BODY.h, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', left: BACK_VISIBLE.x + BACK_VISIBLE.w / 2 - TICK / 2, top: BACK_VISIBLE.y + BACK_VISIBLE.h / 2 - TICK / 2 + 6, height: TICK, overflow: 'hidden' },
  dots: { flexDirection: 'row', alignItems: 'center' },
  below: { position: 'absolute', top: '50%', left: 32, right: 32, marginTop: MARK.h / 2 - S.lift + 28, alignItems: 'center' },
  typeBox: { alignSelf: 'center' },
  hidden: { opacity: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  caretSpace: { width: S.caret.w + 2, height: S.caret.h },
  typed: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center' },
  caret: { width: S.caret.w, height: S.caret.h, marginLeft: 2, borderRadius: 1 },
  slogan: { marginTop: 6 },
  bubble: {
    marginTop: 12,
    paddingHorizontal: S.bubble.padX,
    paddingVertical: S.bubble.padY,
    borderRadius: S.bubble.radius,
    borderBottomLeftRadius: 4,
    overflow: 'hidden',
    transformOrigin: 'left bottom',
  },
  bubbleFill: { borderRadius: S.bubble.radius, borderBottomLeftRadius: 4 },
  bubbleDots: { alignItems: 'center', justifyContent: 'center' },
  wipe: { marginTop: 4 },
  cover: { position: 'absolute', left: -4, right: -4, top: 0, bottom: 0, transformOrigin: 'right' },
});
