import { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Flag } from '@/components/auth/Flag';
import { Icon } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import type { Country } from '@/data/countries';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { states, typography } from '@/theme/tokens';
import { cleanNational, formatNational, placeholderFor } from '@/utils/phone';

const P = metrics.auth.input;

type Props = {
  country: Country;
  onPressCountry: () => void;
  value: string;
  onChange: (digits: string) => void;
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onSubmit: () => void;
};

/** "Input" — flag + chevron (opens the country list), "(+code)", number; 3px underline (idle / focused colours from frames). */
export const PhoneInput = forwardRef<TextInputInstance, Props>(function PhoneInput({ country, onPressCountry, value, onChange, focused, onFocus, onBlur, onSubmit }, ref) {
  const { colors } = useTheme();
  const [codeWidth, setCodeWidth] = useState(0);
  // UK keeps the exact Figma x (156.3); wider codes ("+880") push the number right instead of overlapping.
  const numberLeft = Math.max(P.numberLeft, P.codeLeft + codeWidth + P.minCodeGap);
  return (
    <View style={[styles.input, { borderBottomColor: focused ? colors.inputLineFocus : colors.inputLine }]}>
      <Pressable feedback="chip" accessibilityLabel={`Country: ${country.name}, plus ${country.dial}. Change country`} onPress={onPressCountry} style={styles.select} hitSlop={P.minCodeGap}>
        <Animated.View key={country.code} entering={FadeIn.duration(motion.popup)} exiting={FadeOut.duration(motion.popup)}>
          <Flag country={country} />
        </Animated.View>
        <View style={styles.chevron}>
          <Icon name="Custom_ChevronDown" color={colors.icon} />
        </View>
      </Pressable>
      <Text variant="24/light" color="textMuted" style={styles.code} onLayout={(e) => setCodeWidth(e.nativeEvent.layout.width)}>
        {`(+${country.dial})`}
      </Text>
      <TextInput
        ref={ref}
        value={formatNational(country.code, value)}
        onChangeText={(t) => onChange(cleanNational(t))}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmit}
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={placeholderFor(country.code)}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel="Phone number"
        style={[styles.number, { left: numberLeft }, typography['24/regular'], { color: colors.textPrimary }, value ? null : { opacity: states.placeholderOpacity }]}
        selectionColor={colors.accent}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  input: { height: P.height, borderBottomWidth: P.underline, flexDirection: 'row', alignItems: 'center' },
  select: { position: 'absolute', left: P.flagLeft, flexDirection: 'row', alignItems: 'center' },
  chevron: { marginLeft: P.chevronGap - P.chevronStroke },
  code: { position: 'absolute', left: P.codeLeft },
  number: { position: 'absolute', right: 0, padding: 0, outlineWidth: 0 },
});
