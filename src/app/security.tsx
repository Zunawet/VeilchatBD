import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PageHeader } from '@/components/PageHeader';
import { SuccessModal } from '@/components/settings/SuccessModal';
import { Icon } from '@/components/icons/Icon';
import { SettingsSkeleton } from '@/components/motion/Skeleton';
import { SettingDivider, SettingRow } from '@/components/settings/SettingRow';
import { IconButtonMd } from '@/components/ui/Buttons';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { authenticateBiometric, biometricAvailable, clearPin, type Biometric } from '@/auth/lock';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { useReveal } from '@/hooks/useHydrated';
import { useFrameInsets } from '@/hooks/useInsets';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';
import { radius, states } from '@/theme/tokens';

const P = metrics.profile;

/** Frames: Security_9 / Security_2 (+ Setting PIN Security _ Done success modal for biometrics). */
export default function SecurityScreen() {
  const { colors } = useTheme();
  const { bottom } = useFrameInsets();
  const security = useSettings((s) => s.security);
  const pinHash = useSettings((s) => s.pinHash);
  const setSecurity = useSettings((s) => s.setSecurity);
  const [notice, setNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const ready = useReveal('security');

  const toggleBiometric = async (kind: Biometric, on: boolean) => {
    setNotice(null);
    if (!on) {
      setSecurity({ [kind]: false });
      return;
    }
    if (!(await biometricAvailable(kind))) {
      setNotice(kind === 'face' ? 'Face unlock isn’t set up on this device.' : 'No fingerprint is enrolled on this device.');
      return;
    }
    if (await authenticateBiometric(kind === 'face' ? 'Scan your face to turn on Face Recognition' : 'Touch the sensor to turn on Fingerprint Security')) {
      setSecurity({ [kind]: true, enabled: true });
      setSuccess(true);
    }
  };

  return (
    <View style={[layoutStyles.fill, { backgroundColor: colors.bg }]}>
      <PageHeader title="Security" right={<IconButtonMd icon="Outline_MenuDots" label="More" onPress={() => router.push('/privacy')} filled />} />
      {!ready ? (
        <View style={styles.rows}>
          <SettingsSkeleton rows={5} label="Loading security settings" />
        </View>
      ) : (
      <View style={styles.rows}>
        <SettingRow i={0} icon="Outline_ShieldUser" label="Security" toggle={{ value: security.enabled, onChange: (v) => setSecurity({ enabled: v }) }} />
        <SettingDivider i={1} />
        <SettingRow i={2}
          icon="Outline_Password"
          label="PIN Security"
          toggle={{
            value: security.pin && !!pinHash,
            onChange: (v) => {
              if (v) router.push({ pathname: '/pin', params: { mode: 'setup' } });
              else clearPin();
            },
          }}
        />
        <SettingRow i={3} icon="Outline_FaceScanSquare" label="Face Recognition" toggle={{ value: security.face, onChange: (v) => void toggleBiometric('face', v) }} />
        <SettingRow i={4} icon="Outline_ObjectScan" label="Fingerprint Security" toggle={{ value: security.fingerprint, onChange: (v) => void toggleBiometric('fingerprint', v) }} />
        {notice ? (
          <Text variant="16/regular" color="textMeta" accessibilityLiveRegion="polite" style={styles.notice}>
            {notice}
          </Text>
        ) : null}
      </View>
      )}

      <Pressable
        accessibilityLabel="Change PIN"
        accessibilityState={{ disabled: !pinHash }}
        disabled={!pinHash}
        haptic
        onPress={() => router.push({ pathname: '/pin', params: { mode: 'change' } })}
        style={[styles.change, { backgroundColor: colors.solidButtonBg, bottom: metrics.page.footerBottom + bottom }, pinHash ? null : { opacity: states.disabledOpacity }]}>
        <Icon name="Outline_Pen" size={P.button.icon} color={colors.onPrimary} />
        <Text variant="18/semiBold" color="onPrimary" style={styles.changeLabel}>
          Change PIN
        </Text>
      </Pressable>
      <SuccessModal visible={success} onDone={() => setSuccess(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: metrics.page.contentGap, gap: metrics.settings.gap },
  notice: { marginHorizontal: metrics.frame.margin },
  change: {
    position: 'absolute',
    left: metrics.frame.margin,
    right: metrics.frame.margin,
    height: P.button.height,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeLabel: { marginLeft: P.button.iconGap },
});
