import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { springs } from '@/theme/motion';
import { radius } from '@/theme/tokens';

const S = metrics.switch;
const TRAVEL = S.width - S.knob - S.pad * 2;

/** Figma toggle (More_9 / Security_9): 50 × 22 pill, off neutral-100, on Gradient Light Blue, white knob. */
export function Switch({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { colors } = useTheme();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.set(withSpring(value ? 1 : 0, springs.tab));
  }, [value, on]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: on.value * TRAVEL }] }));
  const fill = useAnimatedStyle(() => ({ opacity: on.value }));
  const press = useAnimatedStyle(() => ({ transform: [{ scaleX: interpolate(on.value, [0, 0.5, 1], [1, 1.04, 1]) }] }));
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      onPress={() => onChange(!value)}
      disabled={disabled}
      haptic
      feedback="chip"
      hitSlop={8}>
      <Animated.View style={[styles.track, { backgroundColor: colors.switchOff }, press]}>
        <Animated.View style={[StyleSheet.absoluteFill, fill]}>
          <Gradient style={styles.fill} />
        </Animated.View>
        <Animated.View style={[styles.knob, { backgroundColor: colors.switchKnob }, knob]} />
      </Animated.View>
    </Pressable>
  );
}

/** non-interactive spacer with the switch footprint (keeps rows aligned) */
export function SwitchSpacer() {
  return <View style={styles.spacer} />;
}

const styles = StyleSheet.create({
  track: { width: S.width, height: S.height, borderRadius: radius.full, overflow: 'hidden', justifyContent: 'center' },
  fill: { flex: 1, borderRadius: radius.full },
  knob: { position: 'absolute', left: S.pad, width: S.knob, height: S.knob, borderRadius: radius.full },
  spacer: { width: S.width },
});
