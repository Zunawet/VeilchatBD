import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameWidth } from '@/hooks/useFrameWidth';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Disc } from '@/components/decor/Disc';
import type { IconName } from '@/components/icons/Icon';
import { PillButton } from '@/components/ui/Buttons';
import { Gradient } from '@/components/ui/Gradient';
import { Text } from '@/components/ui/Text';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';

const A = metrics.auth;

type DiscX = 'default' | 'otp' | 'center';
type DiscY = 'default' | 'keyboard' | 'center';

type Props = {
  title: string;
  subtitle?: string;
  caption?: string;
  pill: { title: string; onPress: () => void; leading?: IconName; wide?: boolean };
  /** Login: title left / pill right. Sign Up: pill (← Login) left / title + subtitle right-aligned. */
  align?: 'start' | 'end';
  /** disc position variants measured from Login / Sign Up frames (Sign Up = 'otp' x; User Information = 'center') */
  discX: DiscX;
  discY: DiscY;
  /** extra header content (User Information avatar) */
  children?: ReactNode;
};

const discLeft = (x: DiscX) => (x === 'otp' ? A.disc.leftOtp : x === 'center' ? A.disc.leftCenter : A.disc.left);
const discTop = (y: DiscY) => (y === 'keyboard' ? A.disc.topKeyboard : y === 'center' ? A.disc.topCenter : A.disc.top);

/** Shared header of Login / Sign Up frames: light-blue disc (940, stroke 60) + title row + subtitle. */
export function AuthHeader({ title, subtitle, caption, pill, align = 'start', discX, discY, children }: Props) {
  const { colors } = useTheme();
  const width = useFrameWidth();
  const { topShift } = useFrameInsets();
  const left = useSharedValue<number>(discLeft(discX));
  const top = useSharedValue<number>(discTop(discY));
  const flat = useSharedValue<number>(discY === 'keyboard' ? 1 : 0);
  const end = align === 'end';

  useEffect(() => {
    left.set(withTiming(discLeft(discX), { duration: motion.disc }));
    top.set(withTiming(discTop(discY), { duration: motion.disc }));
    flat.set(withTiming(discY === 'keyboard' ? 1 : 0, { duration: motion.disc }));
  }, [discX, discY, left, top, flat]);

  const r = A.disc.size / 2;
  const discStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: left.value - A.disc.left }, { translateY: top.value - A.disc.top + topShift }],
    opacity: 1 - flat.value,
  }));
  const bandStyle = useAnimatedStyle(() => ({ opacity: flat.value }));
  const fillHeight = A.disc.flatFill + topShift;

  return (
    <>
      <Animated.View style={[styles.band, bandStyle]} pointerEvents="none">
        {colors.headerDiscSolid ? (
          <View style={{ height: fillHeight, backgroundColor: colors.headerDiscSolid }} />
        ) : (
          <Gradient style={{ height: fillHeight }} />
        )}
        <View style={[styles.bandStroke, { backgroundColor: colors.headerDiscStroke }]} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, discStyle]} pointerEvents="none">
        <Disc
          cx={A.disc.left + r + (width - metrics.frame.width) / 2}
          cy={A.disc.top + r}
          r={r}
          strokeWidth={A.disc.stroke}
          stroke={colors.headerDiscStroke}
          fill={colors.headerDiscSolid}
        />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.titleRow, end ? styles.titleRowEnd : null, { top: A.titleRowTop + topShift }]}>
        <Text variant="authTitle" color="textOnHeader" accessibilityRole="header">
          {title}
        </Text>
        <PillButton title={pill.title} onPress={pill.onPress} leading={pill.leading} wide={pill.wide} />
      </View>
      {subtitle ? (
        <View pointerEvents="none" style={[styles.subtitle, end ? styles.subtitleEnd : null, { top: A.subtitleTop + topShift }]}>
          <Text variant="authSubtitle" color="textOnHeader" align={end ? 'right' : undefined}>
            {subtitle}
          </Text>
          {caption ? (
            <View style={styles.caption} accessible accessibilityLabel={caption.replace('\n', ' ')}>
              {/* one line per caption line; long values (emails) shorten in the middle instead of wrapping over the disc edge */}
              {caption.split('\n').map((line) => (
                <Text key={line} variant="authCaption" color="textOnHeader" align={end ? 'right' : undefined} numberOfLines={1} ellipsizeMode="middle">
                  {line}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
      {children}
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    position: 'absolute',
    left: metrics.frame.margin + metrics.auth.titleInset,
    right: metrics.frame.margin,
    height: metrics.pill.height,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  band: { position: 'absolute', top: 0, left: 0, right: 0 },
  bandStroke: { height: A.disc.stroke },
  /** Sign Up: "← Login" pill at x 32, "Register" glyph ends at x 359 → both sides inset 8 */
  titleRowEnd: { flexDirection: 'row-reverse', right: metrics.frame.margin + metrics.auth.titleInset },
  subtitle: { position: 'absolute', left: metrics.frame.margin + metrics.auth.titleInset, right: metrics.frame.margin },
  subtitleEnd: { right: metrics.frame.margin + metrics.auth.titleInset },
  caption: { marginTop: A.captionGap, marginLeft: A.captionInset },
});
