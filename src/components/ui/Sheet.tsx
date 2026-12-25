import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { WebFrame } from '@/components/WebFrame';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion, springs } from '@/theme/motion';
import { radius } from '@/theme/tokens';

const S = metrics.sheet;
const OFFSCREEN: number = metrics.frame.height;

/**
 * Bottom sheet from Profile _ Edit / Add members to group: r22 top corners, 61×4 grabber,
 * centred title. Hugs its content (or `fill` for list sheets that start near the top).
 */
export function Sheet({ visible, title, onClose, children, top }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; top?: number }) {
  const { colors } = useTheme();
  // stays true while the exit animation plays after `visible` turns false
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(OFFSCREEN);
  const scrim = useSharedValue(0);
  useEffect(() => {
    if (visible) {
      y.set(withSpring(0, springs.sheet));
      scrim.set(withTiming(1, { duration: motion.scrim }));
      AccessibilityInfo.announceForAccessibility(title);
      const t = setTimeout(() => setMounted(true), 0);
      return () => clearTimeout(t);
    }
    y.set(
      withTiming(OFFSCREEN, {
        duration: motion.sheet,
        easing: Easing.in(Easing.cubic),
      }),
    );
    scrim.set(withTiming(0, { duration: motion.sheet }));
    const t = setTimeout(() => setMounted(false), motion.sheet);
    return () => clearTimeout(t);
  }, [visible, y, scrim, title]);
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));

  return (
    <Modal visible={visible || mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrimStyle]}>
        <Pressable accessibilityLabel={`Close ${title}`} feedback="none" onPress={onClose} style={layoutStyles.fill} />
      </Animated.View>
      <WebFrame overlay backdrop={false}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav} pointerEvents="box-none">
          <Animated.View accessibilityViewIsModal style={[styles.sheet, top !== undefined ? { top } : null, { backgroundColor: colors.modalSheetBg }, sheetStyle]}>
            <View style={[styles.grabber, { backgroundColor: colors.grabber }]} />
            <Text variant="sheetTitle" color="sheetTitle" align="center" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </WebFrame>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kav: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: S.bottom,
  },
  grabber: {
    alignSelf: 'center',
    marginTop: S.grabber.top,
    width: S.grabber.width,
    height: S.grabber.height,
    borderRadius: radius.full,
  },
  title: { marginTop: S.titleTop - S.grabber.top - S.grabber.height },
});
