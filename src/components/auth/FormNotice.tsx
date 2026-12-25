import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { Text } from '@/components/ui/Text';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';

export type Notice = { text: string; tone: 'error' | 'info' } | null;

/** Message under an auth form: errors in the OTP-error colour, confirmations in the hint colour. */
export function FormNotice({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <Animated.View key={notice.text} entering={FadeInDown.duration(motion.popup)} exiting={FadeOut.duration(motion.popup)} style={styles.wrap}>
      <Text variant="16/regular" color={notice.tone === 'error' ? 'errorText' : 'textHint'} align="center" accessibilityLiveRegion="polite">
        {notice.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: metrics.auth.otp.errorTop },
});
