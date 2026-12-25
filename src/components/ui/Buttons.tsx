import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icons/Icon';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { radius, shadows } from '@/theme/tokens';
import { Spinner } from '@/components/motion/Spinner';

/** "Button Md" — 42 round, white@10% fill, Shadow (0 4 12 6%). */
export function IconButtonMd({
  icon,
  label,
  onPress,
  filled = false,
  iconSize = metrics.buttonMd.icon,
  disabled,
  shadow = true,
  bare = false,
  iconColor,
  original = false,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  /** Button Md_66 (menu) is solid white in light, white@10% in dark */
  filled?: boolean;
  iconSize?: number;
  disabled?: boolean;
  /** contact-row and composer Button Md have no drop shadow */
  shadow?: boolean;
  /** no fill (contact-row video/phone: fill absent in dark frames, invisible white@10% in light) */
  bare?: boolean;
  /** override icon colour (e.g. white on the blue header band) */
  iconColor?: string;
  /** keep the vector's own (gradient) colours, e.g. composer plus */
  original?: boolean;
}) {
  const { colors, scheme } = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      style={[
        styles.md,
        bare ? null : { backgroundColor: filled && scheme === 'light' ? colors.surface : colors.iconButtonBg },
        shadow ? { boxShadow: shadows.base } : null,
      ]}>
      <Icon name={icon} size={original ? undefined : iconSize} color={iconColor ?? colors.icon} original={original} />
    </Pressable>
  );
}

/** Large CTA "Button" 345×60 r30, Gradient Light Blue, Shadow-Dark. */
export function GradientButton({
  title,
  onPress,
  disabled,
  loading = false,
  labelVariant = '24/bold',
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** About App's "Other Apps" CTA uses 20/bold */
  labelVariant?: '24/bold' | '20/bold';
}) {
  return (
    <Pressable accessibilityLabel={title} accessibilityState={{ disabled: !!disabled, busy: loading }} onPress={loading ? undefined : onPress} disabled={disabled} haptic feedback="chip" style={styles.lgWrap}>
      <Gradient style={[styles.lg, styles.lgRow]}>
        {loading ? (
          <Animated.View entering={ZoomIn.duration(motion.popup)}>
            <Spinner tone="light" label="Please wait" />
          </Animated.View>
        ) : null}
        <Text variant={labelVariant} color="onAccentStrong">
          {title}
        </Text>
      </Gradient>
    </Pressable>
  );
}

/** Round 60 CTA with Arrow Right (Login / OTP). Disabled = layer opacity 0.4. */
export function RoundArrowButton({ label, onPress, disabled, loading = false }: { label: string; onPress?: () => void; disabled?: boolean; loading?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, busy: loading }} onPress={loading ? undefined : onPress} disabled={disabled} haptic style={styles.roundWrap}>
      <Gradient style={styles.round}>
        {loading ? (
          <Animated.View key="busy" entering={FadeIn.duration(motion.popup)}>
            <Spinner tone="light" label="Please wait" />
          </Animated.View>
        ) : (
          <Animated.View key="arrow" entering={ZoomIn.duration(motion.popup)}>
            <Icon name="Outline_ArrowRight" color={colors.onPrimary} />
          </Animated.View>
        )}
      </Gradient>
    </Pressable>
  );
}

/** Pill button (Register) 112×53, blue-50 / neutral-900. Sign Up "← Login" pill is 127 wide. */
export function PillButton({ title, onPress, leading, wide = false }: { title: string; onPress?: () => void; leading?: IconName; wide?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityLabel={title} onPress={onPress} style={[styles.pill, wide ? styles.pillWide : null, { backgroundColor: colors.pillBg }]}>
      <View style={styles.pillRow}>
        {leading ? (
          <View style={styles.pillLeading}>
            <Icon name={leading} size={metrics.buttonMd.icon} color={colors.pillText} />
          </View>
        ) : null}
        <Text variant="18/semiBold" color="pillText">
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  md: {
    width: metrics.buttonMd.size,
    height: metrics.buttonMd.size,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lgWrap: { borderRadius: metrics.buttonLg.radius, boxShadow: shadows.s1 },
  lg: {
    height: metrics.buttonLg.height,
    borderRadius: metrics.buttonLg.radius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lgRow: { flexDirection: 'row', gap: metrics.spinner.labelGap },
  roundWrap: { borderRadius: radius.full, boxShadow: shadows.s1 },
  round: {
    width: metrics.buttonRound.size,
    height: metrics.buttonRound.size,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    width: metrics.pill.width,
    height: metrics.pill.height,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillWide: { width: metrics.pill.widthBack },
  pillLeading: { marginRight: metrics.pill.leadingGap },
  pillRow: { flexDirection: 'row', alignItems: 'center' },
});
