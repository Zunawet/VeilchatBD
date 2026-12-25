import { forwardRef, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { Icon, type IconName } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { states, typography } from '@/theme/tokens';

const F = metrics.addFriend.field;

type Props = TextInputProps & {
  /** Profile _ Edit sheet: dark mode uses a lighter border on the neutral-700 sheet */
  inSheet?: boolean;
  label: string;
  /** trailing icon (Birthday calendar, Gender chevron) */
  trailing?: IconName;
  /** whole field acts as a button (dropdowns) */
  onPressField?: () => void;
  /** shown under the field (validation) */
  error?: string;
  children?: ReactNode;
};

/** Profile _ Edit field: label 14/regular neutral-500 · 8 · 56 box, 1px neutral-100 border, r8, text 16/regular. */
export const FormField = forwardRef<TextInputInstance, Props>(function FormField({ label, trailing, onPressField, error, value, editable = true, inSheet = false, style, ...rest }, ref) {
  const { colors } = useTheme();
  const box = [styles.box, { borderColor: error ? colors.otpLineError : inSheet ? colors.sheetFieldBorder : colors.fieldBorder }];
  return (
    <View>
      <Text variant="14/regular" color="fieldLabel" style={styles.label}>
        {label}
      </Text>
      {onPressField ? (
        <Pressable accessibilityLabel={`${label}: ${value || 'not set'}`} accessibilityHint="Opens the options" feedback="row" onPress={onPressField} style={box}>
          <Text variant="16/regular" color="fieldText" style={styles.flex}>
            {value}
          </Text>
          {trailing ? <Icon name={trailing} size={metrics.buttonMd.icon} color={colors.icon} /> : null}
        </Pressable>
      ) : (
        <View style={box}>
          <TextInput
            ref={ref}
            value={value}
            editable={editable}
            accessibilityLabel={label}
            placeholderTextColor={colors.fieldPlaceholder}
            style={[typography['16/regular'], styles.input, { color: colors.fieldText }, value ? null : { opacity: states.placeholderOpacity }, style]}
            {...rest}
          />
          {trailing ? <Icon name={trailing} size={metrics.buttonMd.icon} color={colors.icon} /> : null}
        </View>
      )}
      {error ? (
        <Text variant="12/regular" color="errorText" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  label: { marginBottom: metrics.sheet.labelToField, lineHeight: metrics.sheet.labelLine },
  box: { height: F.height, borderWidth: F.border, borderRadius: F.radius, paddingHorizontal: F.padX, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, padding: 0, outlineWidth: 0 },
  flex: { flex: 1 },
  error: { marginTop: metrics.auth.field.hintTop },
});
