import { useEffect, type ReactNode } from 'react';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/motion';

/** Breathing opacity while something is in progress (e.g. a message that is still sending). */
export function Pulse({ children, active = true }: { children: ReactNode; active?: boolean }) {
  const o = useSharedValue(1);
  useEffect(() => {
    if (active) o.set(withRepeat(withTiming(motion.pulseLow, { duration: motion.pulse, easing: Easing.inOut(Easing.quad) }), -1, true));
    else o.set(withTiming(1, { duration: motion.popup }));
    return () => cancelAnimation(o);
  }, [active, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
