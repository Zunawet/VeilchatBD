import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { palette, radius } from '@/theme/tokens';
import { Spinner } from '@/components/motion/Spinner';

const S = metrics.auth.social;
const D = metrics.auth.divider;

/** Google "G" mark (Google Sign-In branding; keeps its own colours in both themes). */
export function GoogleMark({ size = S.icon }: { size?: number }) {
  const b = palette.brand;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill={b.googleRed} d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill={b.googleBlue} d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill={b.googleYellow} d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill={b.googleGreen} d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </Svg>
    </View>
  );
}

/** "or" separator between the email form and Google (not in Figma — field stroke + meta text). */
export function OrDivider() {
  const { colors } = useTheme();
  return (
    <View style={styles.divider} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.line, { backgroundColor: colors.fieldBorder }]} />
      <Text variant="16/regular" color="textMeta" style={styles.or}>
        or
      </Text>
      <View style={[styles.line, { backgroundColor: colors.fieldBorder }]} />
    </View>
  );
}

/** "Continue with Google" — pill like the Figma pill buttons, outlined with the Add Friend field stroke. */
export function GoogleButton({ title, onPress, loading = false, disabled = false }: { title: string; onPress: () => void; loading?: boolean; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityState={{ busy: loading, disabled }}
      onPress={onPress}
      disabled={disabled || loading}
      feedback="chip"
      haptic
      style={[styles.button, { backgroundColor: colors.socialBg, borderColor: colors.fieldBorder }]}>
      {loading ? (
        <Animated.View entering={FadeIn.duration(motion.popup)}>
          <Spinner label="Please wait" />
        </Animated.View>
      ) : (
        <View style={styles.row}>
          <GoogleMark />
          <Text variant="18/semiBold" color="textPrimary" style={styles.label}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  divider: { flexDirection: 'row', alignItems: 'center', marginTop: D.gap },
  line: { flex: 1, height: D.line },
  or: { marginHorizontal: D.labelPad },
  button: { height: S.height, borderRadius: radius.full, borderWidth: S.border, alignItems: 'center', justifyContent: 'center', marginTop: D.gap },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { marginLeft: S.labelGap },
});
