import { StyleSheet, View } from 'react-native';
import { useFrameWidth } from '@/hooks/useFrameWidth';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';

import { Icon } from '@/components/icons/Icon';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { curves, motion } from '@/theme/motion';
import { radius } from '@/theme/tokens';

const V = metrics.auth.avatar;

/**
 * Sign Up _ User Information avatar: 140 white@50% disc with the white person glyph + blue-600 pen badge.
 * The badge is decorative for now — profile photos are not sent over P2P yet (reported to the user).
 */
export function AvatarPlaceholder() {
  const { colors } = useTheme();
  const width = useFrameWidth();
  const { topShift } = useFrameInsets();
  const dx = (width - metrics.frame.width) / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        entering={ZoomIn.duration(motion.popup).easing(curves.outBack)}
        style={[styles.avatar, { left: dx + V.left, top: V.top + topShift, backgroundColor: colors.avatarPlaceholder }]}>
        <View style={[styles.head, { backgroundColor: colors.avatarGlyph }]} />
        <Svg width={V.body.width} height={V.body.height} style={styles.body}>
          <Ellipse cx={V.body.width / 2} cy={V.body.height / 2} rx={V.body.width / 2} ry={V.body.height / 2} fill={colors.avatarGlyph} />
        </Svg>
      </Animated.View>
      <View style={[styles.edit, { left: dx + V.editLeft, top: V.editTop + topShift, backgroundColor: colors.avatarEditBg }]}>
        <Icon name="Bold_Pen" size={V.editIcon} color={colors.onPrimary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { position: 'absolute', width: V.size, height: V.size, borderRadius: radius.full, alignItems: 'center', overflow: 'hidden' },
  head: { position: 'absolute', top: V.headTop, width: V.head, height: V.head, borderRadius: radius.full },
  body: { position: 'absolute', top: V.body.top },
  edit: { position: 'absolute', width: V.edit, height: V.edit, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
