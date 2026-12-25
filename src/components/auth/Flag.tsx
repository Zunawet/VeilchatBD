import { Image } from 'expo-image';
import { StyleSheet, Text as RNText, View } from 'react-native';

import type { Country } from '@/data/countries';
import { flags } from '@/theme/assets';
import { metrics } from '@/theme/metrics';

const P = metrics.auth.input;

/** 33×24 flag box: the Figma UK flag asset, other countries as their emoji flag in the same box. */
export function Flag({ country }: { country: Country }) {
  if (country.code === 'GB') return <Image source={flags.uk} style={styles.box} accessibilityIgnoresInvertColors />;
  return (
    <View style={styles.box}>
      <RNText style={styles.emoji} allowFontScaling={false}>
        {country.flag}
      </RNText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: P.flagWidth, height: P.flagHeight, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  emoji: { fontSize: metrics.countryPicker.flagFont, lineHeight: P.flagHeight + metrics.countryPicker.flagFont / 4 },
});
