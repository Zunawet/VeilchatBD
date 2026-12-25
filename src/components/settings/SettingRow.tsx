import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { Switch } from '@/components/ui/Switch';
import { Text } from '@/components/ui/Text';
import { Rise } from '@/motion/kit';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';

const S = metrics.settings;

/** horizontal inset of rows; SettingsCard sets 16 (rows sit inside a rounded card) */
export const RowInset = createContext<number>(metrics.frame.margin);

type Props = {
  icon: IconName;
  label: string;
  /** red label + icon (Logout) */
  danger?: boolean;
  /** toggle on the right */
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  /** chevron on the right (row opens a screen) */
  onPress?: () => void;
  /** custom right side (Language dropdown) */
  right?: ReactNode;
  /** a11y hint for what the row opens */
  hint?: string;
  /** hide the chevron on pressable rows whose right side is a value (swatches) */
  chevron?: boolean;
  /** position on the screen → staggered rise-in on mount (omit = no entrance) */
  i?: number;
};

/** More_9 / Security_9 row: icon 20 · label 16/semiBold · [switch] [chevron]. */
export function SettingRow({ i, ...p }: Props) {
  if (i === undefined) return <RowBody {...p} />;
  return (
    <Rise i={i} dy={8}>
      <RowBody {...p} />
    </Rise>
  );
}

function RowBody({ icon, label, danger, toggle, onPress, right, hint, chevron = true }: Omit<Props, 'i'>) {
  const { colors } = useTheme();
  const inset = useContext(RowInset);
  const tint = danger ? colors.danger : colors.icon;
  const body = (
    <>
      <Icon name={icon} size={S.icon} color={tint} />
      <Text variant="16/semiBold" color={danger ? 'danger' : 'textPrimary'} numberOfLines={1} style={styles.label}>
        {label}
      </Text>
      {right}
      {toggle ? <Switch value={toggle.value} onChange={toggle.onChange} label={label} /> : null}
      {toggle && onPress ? <View style={styles.switchGap} /> : null}
      {onPress && !danger && chevron ? <Icon name="Outline_AltArrowRight" size={S.chevron} color={colors.icon} /> : null}
    </>
  );
  // a row with both a switch and a chevron: the switch toggles, the rest of the row opens the screen
  if (onPress) {
    return (
      <Pressable accessibilityLabel={label} accessibilityHint={hint} feedback="row" onPress={onPress} style={[styles.row, { marginHorizontal: inset }]}>
        {body}
      </Pressable>
    );
  }
  return <View style={[styles.row, { marginHorizontal: inset }]}>{body}</View>;
}

export function SettingDivider({ i }: { i?: number }) {
  const { colors } = useTheme();
  const inset = useContext(RowInset);
  const line = <View style={[styles.divider, { backgroundColor: inset === metrics.frame.margin ? colors.divider : colors.hairline, marginHorizontal: inset }]} accessibilityElementsHidden importantForAccessibility="no" />;
  return i === undefined ? line : <Rise i={i} dy={0}>{line}</Rise>;
}

const styles = StyleSheet.create({
  row: { height: S.row, flexDirection: 'row', alignItems: 'center', marginHorizontal: metrics.frame.margin },
  label: { flex: 1, marginLeft: S.labelGap },
  switchGap: { width: S.switchChevronGap },
  divider: { height: S.divider, marginHorizontal: metrics.frame.margin },
});
