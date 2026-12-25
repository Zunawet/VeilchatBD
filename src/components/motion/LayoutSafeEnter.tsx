import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { curves, motion } from '@/theme/motion';

type EnterOptions = {
  /** false → render at rest (no animation) */
  animate?: boolean;
  delay?: number;
  duration?: number;
  /** start offset (px); the view slides from here to 0 */
  dx?: number;
  dy?: number;
  /** start scale (1 = none) */
  scaleFrom?: number;
  easing?: typeof curves.out;
};

/**
 * Entrance animation for rows inside virtualised lists (FlashList).
 *
 * Opacity + transform only, driven by a shared value. Reanimated `entering` layout animations must NOT
 * be used on list rows: on web they briefly take the new view out of layout, FlashList records a ~0
 * height for the row and later rows pile up on top of it (the "overlapping messages" bug).
 */
export function useEnterStyle({ animate = true, delay = 0, duration = motion.bubble, dx = 0, dy = 0, scaleFrom = 1, easing = curves.out }: EnterOptions) {
  const p = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) p.set(withDelay(delay, withTiming(1, { duration, easing })));
  }, [animate, delay, duration, easing, p]);
  return useAnimatedStyle(() => {
    const k = 1 - p.value;
    return {
      opacity: Math.min(1, Math.max(0, p.value)),
      transform: [{ translateX: k * dx }, { translateY: k * dy }, { scale: 1 - k * (1 - scaleFrom) }],
    };
  });
}

/** List-row version of FadeInDown (staggered by `index`), safe inside FlashList. */
export function ListRowEnter({ index, animate = true, duration = motion.bubble, style, children }: { index: number; animate?: boolean; duration?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const enter = useEnterStyle({ animate: animate && index < motion.staggerMax, delay: Math.min(index, motion.staggerMax) * motion.stagger, duration, dy: -motion.rowOffset });
  return <Animated.View style={[style, enter]}>{children}</Animated.View>;
}
