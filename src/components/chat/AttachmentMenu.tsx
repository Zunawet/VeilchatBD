import { StyleSheet } from 'react-native';
import Animated, { FadeIn, Keyframe, ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import type { IconName } from '@/components/icons/iconDefs';
import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion, springs, curves } from '@/theme/motion';
import { palette, radius, shadows } from '@/theme/tokens';

const cardIn = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: motion.rowOffset }, { scale: motion.popupFrom }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: curves.outBack },
}).duration(motion.popup);

const A = metrics.conversation.attachment;

export type AttachmentKind = 'camera' | 'record' | 'contact' | 'gallery' | 'location' | 'document';

const ITEMS: { kind: AttachmentKind; label: string; icon: IconName }[] = [
  { kind: 'camera', label: 'Camera', icon: 'Bold_Camera' },
  { kind: 'record', label: 'Record', icon: 'Bold_Microphone2' },
  { kind: 'contact', label: 'Contact', icon: 'Bold_User' },
  { kind: 'gallery', label: 'Gallery', icon: 'Bold_Gallery' },
  { kind: 'location', label: 'My Location', icon: 'Bold_MapPoint' },
  { kind: 'document', label: 'Document', icon: 'Bold_FileText' },
];

/** PopUp_4 (Chats / Conversation / Attachment). */
/** `lift`: extra space under the composer beyond the Figma frame (e.g. a gesture-bar inset). */
export function AttachmentMenu({ onPick, onDismiss, lift = 0 }: { onPick: (k: AttachmentKind) => void; onDismiss: () => void; lift?: number }) {
  const { colors } = useTheme();
  return (
    <>
      <Animated.View entering={FadeIn.duration(motion.scrim)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityLabel="Close attachments" accessibilityRole="none" feedback="none" onPress={onDismiss} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View entering={cardIn} style={[styles.card, { backgroundColor: colors.popupBg }, lift ? { bottom: styles.card.bottom + lift } : null]} accessibilityRole="menu">
        {ITEMS.map((it, i) => (
          <Pressable
            key={it.kind}
            accessibilityLabel={it.label}
            accessibilityRole="menuitem"
            feedback="chip"
            onPress={() => onPick(it.kind)}
            style={[
              styles.item,
              {
                left: A.firstCenterX + (i % 3) * A.pitchX - A.pitchX / 2,
                top: A.firstTop + Math.floor(i / 3) * A.pitchY,
              },
            ]}>
            <Animated.View entering={ZoomIn.delay(motion.popup / 2 + i * motion.attachStagger).springify().damping(springs.pop.damping).stiffness(springs.pop.stiffness)}>
              <Gradient kind="lightBlue" style={styles.icon}>
                <Icon name={it.icon} size={it.icon === 'Bold_MapPoint' ? undefined : metrics.buttonMd.icon} color={palette.white} secondaryColor={palette.white} />
              </Gradient>
            </Animated.View>
            <Text variant="12/medium" color="textTitle" style={styles.label}>
              {it.label}
            </Text>
          </Pressable>
        ))}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: A.left,
    // anchored to the bottom (Figma: 852 − top − height above the frame bottom) so it always sits above the composer
    bottom: metrics.frame.height - A.top - A.height,
    width: A.width,
    height: A.height,
    borderRadius: radius.md,
    boxShadow: shadows.dark,
  },
  item: { position: 'absolute', width: A.pitchX, alignItems: 'center' },
  icon: { width: A.icon, height: A.icon, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  label: { marginTop: A.labelGap },
});
