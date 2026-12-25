import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { radius } from '@/theme/tokens';

const D = metrics.datePill;

/**
 * Conversation date separator ("Today", "Yesterday", "Monday", "12 Nov") — not in Figma: a 12/medium
 * pill in the incoming-bubble surface, centred in the chat container. Also used for transient toasts.
 */
function DatePillImpl({ label, accessibilityRole = 'header' }: { label: string; accessibilityRole?: 'header' | 'alert' }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole={accessibilityRole}>
      <View style={[styles.pill, { backgroundColor: colors.datePillBg }]}>
        <Text variant="12/medium" color="datePillText">
          {label}
        </Text>
      </View>
    </View>
  );
}

export const DatePill = memo(DatePillImpl);

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  pill: { height: D.height, paddingHorizontal: D.padX, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
