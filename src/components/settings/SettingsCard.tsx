import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { RowInset } from '@/components/settings/SettingRow';
import { Text } from '@/components/ui/Text';
import { Rise } from '@/motion/kit';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { radius } from '@/theme/tokens';

const S = metrics.settings;

/**
 * Settings section: small caps title + rounded card holding SettingRows (rows keep the More_9
 * 30 px height and 16 px rhythm). The card rises in at position `i`; its rows stagger after it.
 */
export function SettingsCard({ title, i = 0, children, style }: { title?: string; i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <Rise i={i} dy={12} from={0.985} style={style}>
      {title ? (
        <Text variant="12/semiBold" color="textMeta" style={styles.title} accessibilityRole="header">
          {title.toUpperCase()}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
        <RowInset.Provider value={16}>{children}</RowInset.Provider>
      </View>
    </Rise>
  );
}

/** light mode: grouped cards sit on a soft grey page (dark mode already contrasts) */
export function useCardPage() {
  const { colors, scheme } = useTheme();
  return scheme === 'dark' ? colors.bg : colors.chatBg;
}

const styles = StyleSheet.create({
  title: { marginHorizontal: 16 + 16, marginBottom: 8, letterSpacing: 0.8 },
  card: { marginHorizontal: 16, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, gap: S.gap },
});
