import { useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { layoutStyles } from '@/theme/layoutStyles';
import { motion, curves } from '@/theme/motion';

export type EnterKind = 'push' | 'modal' | 'fade' | 'none';

const ease = curves.out;
const entering = {
  push: FadeInRight.duration(motion.screen).easing(ease),
  modal: FadeInDown.duration(motion.screen).easing(ease),
  fade: FadeIn.duration(motion.screen),
} as const;

/**
 * Screen enter animation where the native-stack transition can't run:
 *  - web (native-stack transitions don't exist in the browser);
 *  - Android with the phone's animations switched off (`force`) — Android then skips the stack's own
 *    transition, so a shared-value slide/fade (driven by Reanimated, which Veilchat keeps on) stands in.
 * Otherwise children render untouched and the stack's native transition is used (see app/_layout.tsx).
 */
export function ScreenEnter({ kind, force, children }: { kind: EnterKind; force?: boolean; children: ReactNode }) {
  if (kind === 'none') return <>{children}</>;
  if (Platform.OS === 'web') {
    return (
      <Animated.View entering={entering[kind]} style={layoutStyles.fill}>
        {children}
      </Animated.View>
    );
  }
  if (!force) return <>{children}</>;
  return <NativeEnter kind={kind}>{children}</NativeEnter>;
}

function NativeEnter({ kind, children }: { kind: Exclude<EnterKind, 'none'>; children: ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: motion.screen, easing: ease }));
  }, [p]);
  const dx = kind === 'push' ? motion.screenOffset : 0;
  const dy = kind === 'modal' ? motion.screenOffset * 1.5 : 0;
  const a = useAnimatedStyle(() => {
    const k = 1 - p.value;
    return { opacity: p.value, transform: [{ translateX: k * dx }, { translateY: k * dy }] };
  });
  return <Animated.View style={[layoutStyles.fill, a]}>{children}</Animated.View>;
}
