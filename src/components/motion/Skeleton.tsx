import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { radius } from '@/theme/tokens';

const R = metrics.chats.row;
const K = metrics.skeleton;

/** one shared pulse per skeleton group, so every block breathes in sync */
const PulseContext = createContext<SharedValue<number> | null>(null);

export function SkeletonGroup({ children, label = 'Loading' }: { children: ReactNode; label?: string }) {
  const p = useSharedValue(1);
  useEffect(() => {
    p.set(withRepeat(withTiming(motion.pulseLow, { duration: motion.pulse, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(p);
  }, [p]);
  return (
    <PulseContext.Provider value={p}>
      <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite">
        {children}
      </View>
    </PulseContext.Provider>
  );
}

/** a placeholder block (pulses with its SkeletonGroup) */
export function Bone({ width, height, round = false }: { width: DimensionValue; height: number; round?: boolean }) {
  const { colors } = useTheme();
  const p = useContext(PulseContext);
  const style = useAnimatedStyle(() => ({ opacity: p ? p.value : 1 }));
  return <Animated.View style={[{ width, height, borderRadius: round ? radius.full : K.lineRadius, backgroundColor: colors.skeleton }, style]} />;
}

/** loading placeholder with the exact geometry of a Chats / Groups / search-result row */
export function RowSkeleton({ index = 0 }: { index?: number }) {
  // vary line lengths a little so a column of placeholders doesn't look like a barcode
  const shrink = (index % 3) * 0.12;
  return (
    <View style={styles.row}>
      <Bone width={R.avatar} height={R.avatar} round />
      <View style={styles.lines}>
        <Bone width={K.nameW * (1 - shrink)} height={K.line} />
        <Bone width={K.previewW * (1 - shrink / 2)} height={K.line} />
      </View>
    </View>
  );
}

/** a column of row placeholders with the list's row gap */
export function RowSkeletonList({ rows = K.rows, label }: { rows?: number; label?: string }) {
  return (
    <SkeletonGroup label={label}>
      <View style={styles.list}>
        {Array.from({ length: rows }, (_, i) => (
          <RowSkeleton key={i} index={i} />
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** conversation placeholder: incoming / outgoing bubbles in the conversation's geometry */
export function BubblesSkeleton({ label = 'Loading messages' }: { label?: string }) {
  const max = metrics.conversation.bubble.maxWidth;
  return (
    <SkeletonGroup label={label}>
      <View style={styles.bubbles}>
        {K.bubbles.map((b, i) => (
          <View key={i} style={b.mine ? styles.mine : styles.theirs}>
            <BubbleBone width={Math.round(max * b.w)} height={b.h} mine={b.mine} />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

function BubbleBone({ width, height, mine }: { width: number; height: number; mine: boolean }) {
  const { colors } = useTheme();
  const p = useContext(PulseContext);
  const style = useAnimatedStyle(() => ({ opacity: p ? p.value : 1 }));
  const r = metrics.conversation.bubble.radius;
  // the bubble's "tail" corner stays square, like the real bubbles
  const corner = mine ? { borderBottomRightRadius: K.lineRadius } : { borderBottomLeftRadius: K.lineRadius };
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.skeleton }, corner, style]} />;
}

/** settings-list placeholder (More, Security, Notifications…) */
export function SettingsSkeleton({ rows = K.settingRows, label = 'Loading settings' }: { rows?: number; label?: string }) {
  return (
    <SkeletonGroup label={label}>
      <View style={styles.settings}>
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} style={styles.settingRow}>
            <Bone width={K.settingIcon} height={K.settingIcon} round />
            <Bone width={K.settingLabelW * (1 - (i % 3) * 0.15)} height={K.line} />
            <View style={styles.flex} />
            <Bone width={K.settingIcon * 1.6} height={K.line} />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** profile / contact-info placeholder: big round photo, name, detail rows, buttons */
export function ProfileSkeleton({ avatar, top = 0, buttons = 2, label = 'Loading profile' }: { avatar: number; top?: number; buttons?: number; label?: string }) {
  return (
    <SkeletonGroup label={label}>
      <View style={[styles.profile, { paddingTop: top }]}>
        <Bone width={avatar} height={avatar} round />
        <View style={styles.title}>
          <Bone width={K.titleW} height={K.title} />
        </View>
        <View style={styles.infoRows}>
          {Array.from({ length: K.infoRows }, (_, i) => (
            <Bone key={i} width={K.infoRowW * (1 - (i % 3) * 0.12)} height={K.line + 4} />
          ))}
        </View>
        <View style={styles.buttons}>
          {Array.from({ length: buttons }, (_, i) => (
            <Bone key={i} width="100%" height={K.button} />
          ))}
        </View>
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bubbles: { paddingHorizontal: metrics.frame.margin, paddingTop: metrics.conversation.bubble.groupGap, gap: metrics.conversation.bubble.groupGap },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  settings: { paddingHorizontal: metrics.frame.margin },
  settingRow: { height: K.settingRow, flexDirection: 'row', alignItems: 'center', gap: 16 },
  profile: { alignItems: 'center', paddingHorizontal: metrics.frame.margin },
  title: { marginTop: 24 },
  infoRows: { marginTop: 32, gap: 22, alignSelf: 'stretch' },
  buttons: { marginTop: 40, gap: 16, alignSelf: 'stretch' },
  list: { gap: R.gap },
  row: { height: R.height, flexDirection: 'row', alignItems: 'center', marginHorizontal: metrics.frame.margin },
  lines: { position: 'absolute', left: R.textLeft, top: 0, bottom: 0, justifyContent: 'space-between', paddingVertical: (R.height - K.line * 2) / 4 },
});
