import * as Haptics from 'expo-haptics';
import { Platform, Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { motion, pressScale, springs, type PressFeedback } from '@/theme/motion';
import { states } from '@/theme/tokens';

const APressable = Animated.createAnimatedComponent(RNPressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  /** press animation: buttons shrink, rows barely move (default "button") */
  feedback?: PressFeedback;
  /** light haptic tick on press (native only) */
  haptic?: boolean;
};

/** Pressable with a spring press animation + token-driven pressed/disabled feedback. accessibilityLabel is mandatory. */
export function Pressable({ style, disabled, accessibilityRole = 'button', feedback = 'button', haptic = false, onPressIn, onPressOut, onPress, ...rest }: Props) {
  const scale = useSharedValue(1);
  const dim = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: disabled ? states.disabledOpacity : dim.value }));

  const pressIn = (e: GestureResponderEvent) => {
    scale.set(withSpring(pressScale[feedback], springs.press));
    dim.set(withTiming(states.pressedOpacity, { duration: motion.scrim / 2 }));
    onPressIn?.(e);
  };
  const pressOut = (e: GestureResponderEvent) => {
    scale.set(withSpring(1, springs.release));
    dim.set(withTiming(1, { duration: motion.scrim }));
    onPressOut?.(e);
  };
  const press = (e: GestureResponderEvent) => {
    if (haptic && Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress?.(e);
  };

  return (
    <APressable
      {...rest}
      disabled={disabled}
      onPressIn={pressIn}
      onPressOut={pressOut}
      onPress={press}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: !!disabled }}
      style={[style, animated]}
    />
  );
}
