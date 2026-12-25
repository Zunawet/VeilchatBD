/**
 * Shown on the sign-in screens (login / register / verify-email / restore) while "Add account" is
 * in progress: a calm floating strip at the bottom with "Stay on {name}" to go back to the account you came
 * from. Also takes over the Android back button so leaving never logs anybody out.
 */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { abandonSignIn, addingAccount, addingFrom } from '@/accounts/switch';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/ui/Avatar';
import { Pressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { Rise } from '@/motion/kit';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

/** `?add=1` on the route or an add in progress */
export function useAddMode() {
  const { add } = useLocalSearchParams<{ add?: string }>();
  return add === '1' || addingAccount();
}

/** "Stay on {name}": cancel the add and return to the previous account's chats */
export async function stayOnPrevious(): Promise<boolean> {
  return abandonSignIn();
}

export function AddAccountBar({ title = 'Add an account' }: { title?: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const on = useAddMode();
  const [from] = useState(addingFrom);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!on) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!addingAccount()) return false;
      void stayOnPrevious();
      return true;
    });
    return () => sub.remove();
  }, [on]);

  if (!on || !from) return null;
  const name = from.name || from.email;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 12 }]}>
      <Rise dy={10} duration={280} delay={200}>
        <View style={[styles.bar, { backgroundColor: colors.popupBg, borderColor: colors.hairline }]} testID="add-account-bar">
          <View style={[styles.icon, { backgroundColor: colors.softButtonBg }]}>
            <Icon name="Outline_UserPlus" size={16} color={colors.softButtonText} />
          </View>
          <Text variant="14/medium" color="textPrimary" numberOfLines={1} style={styles.text}>
            {title}
          </Text>
          <Pressable
            accessibilityLabel={`Stay on ${name}`}
            feedback="chip"
            haptic
            disabled={leaving}
            onPress={() => {
              setLeaving(true);
              void stayOnPrevious().finally(() => setLeaving(false));
            }}
            style={[styles.stay, { backgroundColor: colors.softButtonBg }]}
            testID="add-account-cancel">
            <Avatar uri={from.avatar} name={name} size={20} />
            <Text variant="12/semiBold" color="softButtonText" numberOfLines={1} style={styles.stayText}>
              Stay on {name.split(' ')[0]}
            </Text>
          </Pressable>
        </View>
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 20 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 6, paddingVertical: 6, borderRadius: radius.full, borderWidth: StyleSheet.hairlineWidth, boxShadow: '0px 6px 18px rgba(0, 0, 0, 0.12)' },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  stay: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 5, paddingRight: 12, borderRadius: radius.full, maxWidth: 170 },
  stayText: { flexShrink: 1 },
});
