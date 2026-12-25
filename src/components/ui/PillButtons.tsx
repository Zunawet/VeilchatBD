import { StyleSheet, View } from 'react-native';

import { Gradient } from '@/components/ui/Gradient';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { radius, shadows } from '@/theme/tokens';
import { Spinner } from '@/components/motion/Spinner';

const B = metrics.sheet.buttons;

/** Sheet / PIN footer: soft "Cancel"/"Skip" pill + gradient "Save"/"Add"/"Continue" pill, 60 tall, 25 apart. */
export function PillButtons({
  cancel,
  confirm,
  onCancel,
  onConfirm,
  disabled,
  busy,
}: {
  cancel: string;
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable accessibilityLabel={cancel} onPress={onCancel} feedback="chip" style={[styles.pill, { backgroundColor: colors.softButtonBg }]}>
        <Text variant="16/medium" color="softButtonText">
          {cancel}
        </Text>
      </Pressable>
      <Pressable
        accessibilityLabel={confirm}
        accessibilityState={{ disabled: !!disabled, busy: !!busy }}
        onPress={busy ? undefined : onConfirm}
        disabled={disabled}
        haptic
        feedback="chip"
        style={[styles.pillWrap, styles.flex]}>
        <Gradient style={styles.pill}>
          {busy ? (
            <Spinner tone="light" label="Please wait" />
          ) : (
            <Text variant="20/bold" color="onPrimary">
              {confirm}
            </Text>
          )}
        </Gradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: B.gap, marginHorizontal: metrics.frame.margin },
  flex: { flex: 1 },
  pillWrap: { borderRadius: radius.full, boxShadow: shadows.s1 },
  pill: { flex: 1, height: B.height, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
