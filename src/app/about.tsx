import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { PageHeader } from '@/components/PageHeader';
import { GradientButton } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useCheckUpdates } from '@/update/useCheckUpdates';
import { useFrameInsets } from '@/hooks/useInsets';
import { useTheme } from '@/theme/ThemeProvider';
import { brand } from '@/theme/assets';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { Rise } from '@/motion/kit';

const A = metrics.about;
const VERSION = Constants.expoConfig?.version ?? '';

/** Frame: About App_2 / About App_5. CTA opens the Privacy Policy (the app has no "other apps"). */
export default function AboutScreen() {
  const { colors, scheme } = useTheme();
  const { topShift, bottom } = useFrameInsets();
  const u = useCheckUpdates();
  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.aboutBg }]}>
      <PageHeader title="About App" />
      <View style={[styles.center, { top: A.markTop + topShift }]}>
        <Rise from={0.85} dy={0} duration={340}>
          <Image source={brand.logoMark[scheme]} style={styles.mark} contentFit="contain" accessibilityElementsHidden />
        </Rise>
        <Animated.View entering={FadeInDown.delay(motion.stagger * 3).duration(motion.bubble)} style={styles.title}>
          <Text variant="40/semiBold" color="aboutTitle" align="center" accessibilityRole="header">
            Veilchat
          </Text>
          <Text variant="18/medium" color="aboutTitle" align="center" style={styles.version}>
            Version {VERSION}
          </Text>
        </Animated.View>
        <Rise i={5} dy={8}>
          <Pressable accessibilityLabel={`Check for updates. ${u.status}`} feedback="chip" haptic onPress={() => void u.run()} style={[styles.check, { borderColor: colors.fieldBorder }]} testID="about-check-updates">
            <Text variant="14/medium" color={u.available ? 'link' : 'textMeta'}>
              {u.available ? `Update to ${u.status.replace(' available', '')}` : u.busy ? 'Checking…' : 'Check for updates'}
            </Text>
          </Pressable>
        </Rise>
      </View>
      <View style={[styles.bottom, { bottom: A.footerBottom + bottom }]}>
        <GradientButton title="Privacy Policy" labelVariant="20/bold" onPress={() => router.push('/privacy')} />
        <View style={styles.footer}>
          <Text variant="credits" color="credits" align="center">
            Peer-to-peer · end-to-end encrypted
          </Text>
          <Text variant="credits" color="credits" align="center">
            Copyright © 2026 <Text variant="creditsStrong" color="credits">Veilchat</Text>.
          </Text>
          <Text variant="credits" color="credits" align="center">
            All rights reserved.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  mark: { width: A.mark.width, height: A.mark.height },
  title: { marginTop: A.titleGap },
  version: { marginTop: A.versionGap },
  check: { marginTop: 18, height: 36, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: metrics.frame.margin, right: metrics.frame.margin },
  footer: { marginTop: A.footerTop },
});
