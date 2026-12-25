import { Image } from 'expo-image';
import { useEffect } from 'react';
import { AccessibilityInfo, Modal, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { layoutStyles } from '@/theme/layoutStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { congrats } from '@/theme/assets';
import { metrics } from '@/theme/metrics';
import { motion, springs } from '@/theme/motion';
import { radius } from '@/theme/tokens';
import { Spinner } from '@/components/motion/Spinner';

const M = metrics.success;

/** Setting PIN Security _ Done: "Congratulations!" card with spinner; closes itself. */
export function SuccessModal({
  visible,
  onDone,
  message = 'Your account is now ready to use.',
  detail = 'Your security settings were saved.',
}: {
  visible: boolean;
  onDone: () => void;
  message?: string;
  detail?: string;
}) {
  const { colors } = useTheme();
  useEffect(() => {
    if (!visible) return;
    AccessibilityInfo.announceForAccessibility(`Congratulations! ${message}`);
    const t = setTimeout(onDone, M.autoCloseMs);
    return () => clearTimeout(t);
  }, [visible, onDone, message]);
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onDone}>
      <Animated.View entering={FadeIn.duration(motion.scrim)} style={[styles.scrim, { backgroundColor: colors.scrim }]}>
        <Animated.View
          entering={ZoomIn.springify().damping(springs.pop.damping).stiffness(springs.pop.stiffness)}
          style={[styles.card, { backgroundColor: colors.modalSheetBg }]}
          accessibilityViewIsModal>
          <Pressable accessibilityLabel="Close" feedback="chip" onPress={onDone} style={styles.close} hitSlop={8}>
            <View style={layoutStyles.cross}>
              <Icon name="Custom_PlusThin" size={M.close} color={colors.textMuted} />
            </View>
          </Pressable>
          <Text variant="22/semiBold" color="textTitle" align="center" accessibilityRole="header">
            Congratulations!
          </Text>
          <Image source={congrats} style={styles.art} accessibilityElementsHidden />
          <Text variant="16/semiBold" color="textTitle" align="center">
            {message}
          </Text>
          <Text variant="16/regular" color="textMeta" align="center" style={styles.detail}>
            {detail}
          </Text>
          <View style={styles.spinner}>
            <Spinner size="lg" label="Finishing" />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    width: M.width,
    borderRadius: radius.md,
    paddingTop: M.padTop,
    paddingHorizontal: M.padX,
    paddingBottom: M.padBottom,
    alignItems: 'center',
  },
  close: { position: 'absolute', top: M.padTop, right: M.padTop },
  art: { width: M.art.width, height: M.art.height, marginVertical: M.artGap },
  detail: { marginTop: M.textGap },
  spinner: {
    marginTop: M.spinnerGap,
    height: M.spinner,
    justifyContent: 'center',
  },
});
