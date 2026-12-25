import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import { Spinner } from '@/components/motion/Spinner';
import { Text } from '@/components/ui/Text';
import { useConnection } from '@/hooks/useConnection';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion, springs } from '@/theme/motion';
import { layers, palette, radius, shadows } from '@/theme/tokens';
import { isQaHarness } from '@/utils/qa';

const K = metrics.connection;
type Shown = 'none' | 'connecting' | 'offline' | 'connected';

/**
 * Floating "Connecting…" pill under a header (absolute — never moves the layout). Appears only after
 * `motion.connectDelay` without a relay (no flash on normal start-up); when the link comes back it
 * flips to "Connected ✓" for a moment, then slides away.
 */
/** `band`: centred inside a blue header band (tab screens — the band's middle is empty); `surface`: floating card under a header */
export function ConnectionPill({ top, variant = 'surface' }: { top: number; variant?: 'band' | 'surface' }) {
  const { colors } = useTheme();
  const conn = useConnection();
  const [shown, setShown] = useState<Shown>('none');
  useEffect(() => {
    let next: Shown | null = null;
    let wait = 0;
    if (conn === 'online') {
      if (shown === 'connecting' || shown === 'offline') next = 'connected';
      else if (shown === 'connected') [next, wait] = ['none', motion.connectedHold];
    } else if (shown !== conn) {
      // first appearance waits a little; switching connecting ⇄ offline is immediate
      [next, wait] = [conn, shown === 'none' || shown === 'connected' ? motion.connectDelay : 0];
    }
    if (next === null) return;
    const target = next;
    const t = setTimeout(() => setShown(target), wait);
    return () => clearTimeout(t);
  }, [conn, shown]);
  // Figma comparison harness (dev web only) has no live relays; keep the frame clean
  if (shown === 'none' || isQaHarness()) return null;
  const label = shown === 'connected' ? 'Connected' : shown === 'offline' ? 'Waiting for network…' : 'Connecting…';
  return (
    <View style={[styles.wrap, { top: variant === 'band' ? top - K.height / 2 : top + K.top }]} pointerEvents="none">
      <Animated.View
        entering={FadeInUp.springify().damping(springs.pop.damping).stiffness(springs.pop.stiffness)}
        exiting={FadeOutUp.duration(motion.popup)}
        style={[styles.pill, variant === 'band' ? styles.onBand : { backgroundColor: colors.popupBg, boxShadow: shadows.popup }]}
        accessibilityLiveRegion="polite"
        accessibilityLabel={label}>
        {shown === 'connected' ? (
          <Animated.View key="ok" entering={ZoomIn.springify().damping(springs.pop.damping).stiffness(springs.pop.stiffness)}>
            <Icon name="Outline_CheckRead" size={metrics.spinner.sm} color={variant === 'band' ? palette.white : colors.accent} />
          </Animated.View>
        ) : (
          <Spinner size="sm" tone={variant === 'band' ? 'light' : 'brand'} label={label} />
        )}
        <Text variant="12/medium" color={variant === 'band' ? 'textOnBand' : shown === 'connected' ? 'link' : 'textMeta'}>
          {label}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: layers.popup, elevation: layers.popup },
  pill: { height: K.height, paddingHorizontal: K.padX, gap: K.gap, borderRadius: radius.full, flexDirection: 'row', alignItems: 'center' },
  onBand: { backgroundColor: palette.overlay.white20 },
});
