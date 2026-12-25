import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated';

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
 * Web only: native-stack transitions don't run in the browser, so the preview gets a matching
 * enter animation. On Android the stack's own native transition is used (see app/_layout.tsx).
 */
export function ScreenEnter({ kind, children }: { kind: EnterKind; children: ReactNode }) {
  if (Platform.OS !== 'web' || kind === 'none') return <>{children}</>;
  return (
    <Animated.View entering={entering[kind]} style={layoutStyles.fill}>
      {children}
    </Animated.View>
  );
}
