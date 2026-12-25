import { forwardRef, useEffect, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { EASE } from '@/motion/kit';
import { motion } from '@/theme/motion';
import { states, typography } from '@/theme/tokens';

const F = metrics.auth.field;
const P = metrics.auth.input;

type Props = {
  icon: IconName;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  /** password field: masked text + Eye / Eye Closed toggle */
  secure?: boolean;
  /** red underline (wrong password etc.) */
  error?: boolean;
} & Pick<TextInputProps, 'keyboardType' | 'autoComplete' | 'textContentType' | 'returnKeyType' | 'onSubmitEditing' | 'autoFocus' | 'onFocus' | 'onBlur' | 'autoCapitalize' | 'submitBehavior'>;

/**
 * "Your Name" field from Sign Up _ User Information (icon + 24 regular text + 3px underline).
 * Email / password reuse it; the eye toggle uses the Figma Eye / Eye Closed icons.
 */
export const AuthField = forwardRef<TextInputInstance, Props>(function AuthField(
  { icon, value, onChangeText, placeholder, accessibilityLabel, secure = false, error = false, onFocus, onBlur, ...input },
  ref,
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  const line = error ? colors.otpLineError : colors.inputLine;
  // focus underline grows out from the left; the icon tints with it
  const f = useSharedValue(0);
  useEffect(() => {
    f.set(withTiming(focused || error ? 1 : 0, { duration: 260, easing: EASE }));
  }, [focused, error, f]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: f.value }], opacity: f.value }));
  return (
    <View style={[styles.field, { borderBottomColor: line }]}>
      <Animated.View pointerEvents="none" style={[styles.focusLine, { backgroundColor: error ? colors.otpLineError : colors.inputLineFocus }, grow]} />
      <View style={styles.icon} pointerEvents="none">
        <Icon name={icon} size={F.icon} color={colors.icon} />
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={accessibilityLabel}
        secureTextEntry={secure && !reveal}
        autoCorrect={false}
        autoCapitalize="none"
        selectionColor={colors.accent}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[typography['24/regular'], styles.input, secure ? styles.inputSecure : null, { color: colors.textPrimary }, value ? null : { opacity: states.placeholderOpacity }]}
        {...input}
      />
      {secure ? (
        <Pressable
          feedback="chip"
          accessibilityLabel={reveal ? 'Hide password' : 'Show password'}
          accessibilityRole="switch"
          accessibilityState={{ checked: reveal }}
          onPress={() => setReveal((r) => !r)}
          style={styles.eye}>
          <Animated.View key={reveal ? 'shown' : 'hidden'} entering={FadeIn.duration(motion.popup)} exiting={FadeOut.duration(motion.popup)}>
            <Icon name={reveal ? 'Outline_Eye' : 'Outline_EyeClosed'} size={F.eyeIcon} color={colors.icon} />
          </Animated.View>
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { height: P.height, borderBottomWidth: P.underline, flexDirection: 'row', alignItems: 'center' },
  icon: { position: 'absolute', left: F.iconLeft },
  input: { position: 'absolute', left: F.textLeft, right: 0, padding: 0, outlineWidth: 0 },
  inputSecure: { right: F.eye },
  focusLine: { position: 'absolute', left: 0, right: 0, bottom: -P.underline, height: Math.max(2, P.underline), transformOrigin: 'left' },
  eye: { position: 'absolute', right: 0, width: F.eye, height: F.eye, alignItems: 'center', justifyContent: 'center' },
});
