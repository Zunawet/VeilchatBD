import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/iconDefs';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { curves, motion } from '@/theme/motion';
import { radius, shadows } from '@/theme/tokens';

const M = metrics.messageMenu;

export type MenuAction = { key: string; label: string; icon: IconName; danger?: boolean; mirror?: boolean; onPress: () => void };

const cardIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: motion.popupFrom }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: curves.outBack },
}).duration(motion.menu);

/**
 * Long-press message menu (not in Figma): the PopUp card style (popupBg, r12, Shadow-Dark) with 48-tall
 * rows — 24 icon + 16/semiBold label like the settings rows. Placed next to the pressed bubble
 * (`anchorY`, relative to the conversation screen), on the bubble's side, and kept inside `areaH`.
 */
export function MessageMenu({
  actions,
  anchorY,
  areaTop,
  areaH,
  side,
  indent = 0,
  onDismiss,
}: {
  actions: MenuAction[];
  anchorY: number;
  /** usable vertical band (the chat container), relative to the screen */
  areaTop: number;
  areaH: number;
  side: 'left' | 'right';
  indent?: number;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const cardH = actions.length * M.row + M.padY * 2;
  // below the finger when it fits, otherwise above it
  const below = anchorY + M.margin;
  const top = Math.max(areaTop + M.margin, Math.min(below + cardH <= areaTop + areaH - M.margin ? below : anchorY - M.margin - cardH, areaTop + areaH - M.margin - cardH));
  const pos = side === 'right' ? { right: metrics.frame.margin, transformOrigin: 'right top' } : { left: metrics.frame.margin + indent, transformOrigin: 'left top' };
  return (
    <>
      <Animated.View entering={FadeIn.duration(motion.menu)} exiting={FadeOut.duration(motion.menu)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityLabel="Close message options" accessibilityRole="none" feedback="none" onPress={onDismiss} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        entering={cardIn}
        exiting={FadeOut.duration(motion.menu)}
        accessibilityRole="menu"
        accessibilityViewIsModal
        style={[styles.card, pos, { top, backgroundColor: colors.popupBg }]}>
        {actions.map((a) => (
          <Pressable key={a.key} accessibilityLabel={a.label} accessibilityRole="menuitem" feedback="row" onPress={a.onPress} style={styles.row}>
            <View style={a.mirror ? styles.mirror : null}>
              <Icon name={a.icon} size={M.icon} color={a.danger ? colors.danger : colors.icon} />
            </View>
            <Text variant="16/semiBold" color={a.danger ? 'danger' : 'textPrimary'} style={styles.label}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', width: M.width, paddingVertical: M.padY, borderRadius: radius.md, boxShadow: shadows.dark },
  row: { height: M.row, flexDirection: 'row', alignItems: 'center', paddingHorizontal: M.padX },
  label: { marginLeft: M.gap },
  mirror: { transform: [{ scaleX: -1 }] },
});
