import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { layoutStyles } from '@/theme/layoutStyles';
import { metrics } from '@/theme/metrics';

const A = metrics.auth;

/** "Remember me" checkbox row from Login / Sign Up frames. */
export function RememberMe() {
  const { colors } = useTheme();
  const rememberMe = useSettings((s) => s.rememberMe);
  const setRememberMe = useSettings((s) => s.setRememberMe);
  return (
    <Pressable
      accessibilityLabel="Remember me"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: rememberMe }}
      onPress={() => setRememberMe(!rememberMe)}
      style={layoutStyles.row}>
      <View style={styles.checkbox}>
        {rememberMe ? <Icon name="Custom_CheckboxOn" original /> : <Icon name="Outline_Stop" size={A.checkbox} color={colors.checkboxOff} />}
      </View>
      <Text variant="16/semiBold" color="textLabel" style={styles.label}>
        Remember me
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  checkbox: { width: A.checkbox, height: A.checkbox, alignItems: 'center', justifyContent: 'center' },
  label: { marginLeft: A.checkboxLabelGap },
});
