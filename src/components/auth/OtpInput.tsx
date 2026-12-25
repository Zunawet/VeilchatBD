import { useEffect, useRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';

import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion, springs } from '@/theme/motion';

const O = metrics.auth.otp;
export const OTP_LENGTH = O.length;

type Props = { value: string; onChange: (v: string) => void; error: boolean; onSubmit: () => void; length?: number; gap?: number; label?: string; oneTimeCode?: boolean };

/** "List" of underline cells (Firebase sends 6 digits). Focus = light-blue, error = red-500 + shake. */
export function OtpInput({ value, onChange, error, onSubmit, length = OTP_LENGTH, gap = O.cellGap, label, oneTimeCode = true }: Props) {
  const { colors } = useTheme();
  const ref = useRef<TextInputInstance>(null);
  const focusIndex = Math.min(value.length, length - 1);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!error) return;
    const step = { duration: motion.shakeStep };
    shake.set(withSequence(withTiming(-motion.shake, step), withTiming(motion.shake, step), withTiming(-motion.shake / 2, step), withTiming(motion.shake / 2, step), withTiming(0, step)));
  }, [error, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return (
    <Pressable accessibilityLabel={label ?? 'One-time code'} accessibilityRole="none" feedback="none" onPress={() => ref.current?.focus()}>
      <Animated.View style={[styles.row, { gap }, shakeStyle]}>
        {Array.from({ length }, (_, i) => {
          const active = i === focusIndex;
          const line = error ? colors.otpLineError : active ? colors.otpLineFocus : colors.otpLine;
          const digit = value[i];
          return (
            <View key={i} style={styles.cell}>
              {digit ? (
                <Animated.View key={`${i}-${digit}`} entering={ZoomIn.springify().damping(springs.pop.damping).stiffness(springs.pop.stiffness)}>
                  <Text variant="40/semiBold">{digit}</Text>
                </Animated.View>
              ) : null}
              <Animated.View style={[styles.line, { backgroundColor: line, transform: [{ scaleX: active && !error ? 1 : motion.lineIdle }] }]} />
            </View>
          );
        })}
      </Animated.View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        onSubmitEditing={onSubmit}
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete={oneTimeCode ? 'one-time-code' : 'off'}
        textContentType={oneTimeCode ? 'oneTimeCode' : 'none'}
        autoFocus
        maxLength={length}
        accessibilityLabel={label ?? `Enter the ${length} digit code`}
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, height: O.cellHeight, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: metrics.auth.input.underline, transitionProperty: ['backgroundColor', 'transform'], transitionDuration: motion.popup },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
