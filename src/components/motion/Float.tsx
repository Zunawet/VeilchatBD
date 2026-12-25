import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/motion';

/** Gentle idle float for empty-state illustrations (transform only — layout never changes). */
export function Float({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: motion.float / 2, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(t);
  }, [t]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: (t.value * 2 - 1) * motion.floatAmp }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
