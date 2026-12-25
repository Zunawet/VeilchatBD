import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { radius, type ColorRoles } from '@/theme/tokens';

type ColorRole = keyof ColorRoles;

const DOTS = [0, 1, 2] as const;

/** Three bouncing dots — shown with "typing" in the chat list and conversation header. */
export function TypingDots({ color = 'accent' }: { color?: ColorRole }) {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {DOTS.map((i) => (
        <Dot key={i} index={i} color={color} />
      ))}
    </View>
  );
}

function Dot({ index, color }: { index: number; color: ColorRole }) {
  const { colors } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    const half = { duration: motion.typingDot / 2, easing: Easing.inOut(Easing.quad) };
    t.set(withDelay(index * (motion.typingDot / DOTS.length), withRepeat(withSequence(withTiming(1, half), withTiming(0, half), withTiming(0, { duration: motion.typingDot / 2 })), -1)));
  }, [index, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -t.value * motion.typingLift }], opacity: 0.4 + t.value * 0.6 }));
  return <Animated.View style={[styles.dot, { backgroundColor: colors[color] }, style]} />;
}

const D = metrics.typingDots;
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: D.gap, height: D.size + motion.typingLift * 2 },
  dot: { width: D.size, height: D.size, borderRadius: radius.full },
});
