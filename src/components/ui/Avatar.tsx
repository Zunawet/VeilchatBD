import { Image } from 'expo-image';

import { motion } from '@/theme/motion';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { avatars, type AvatarKey } from '@/theme/assets';
import { metrics } from '@/theme/metrics';
import { radius } from '@/theme/tokens';

/** Round avatar (Figma "Avatar" 42). Contacts without a photo show initials on accent (pending design — PLAN.md Q-avatar). */
export function Avatar({ avatar, uri, name, size }: { avatar?: AvatarKey; uri?: string; name: string; size: number }) {
  const { colors } = useTheme();
  const box = { width: size, height: size, borderRadius: radius.full };
  // a photo fades in over a skeleton-coloured disc while it decodes
  if (uri) return <Image source={{ uri }} style={[box, { backgroundColor: colors.skeleton }]} transition={motion.popup} accessibilityIgnoresInvertColors />;
  if (avatar) return <Image source={avatars[avatar]} style={box} transition={motion.popup} accessibilityIgnoresInvertColors />;
  // letters only — a phone-number name has no initials, so show the Figma user glyph instead
  const initials = name
    .split(/\s+/)
    .map((p) => (/^\p{L}/u.test(p) ? p[0] : ''))
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <View style={[box, styles.center, { backgroundColor: colors.accent }]}>
      {initials ? (
        <Text variant="16/semiBold" color="onPrimary" style={size !== metrics.chats.row.avatar ? { fontSize: size * metrics.avatarInitials, lineHeight: size * metrics.avatarInitials * metrics.avatarInitialsLh } : null}>
          {initials}
        </Text>
      ) : (
        <Icon name="Bold_User" size={size / 2} color={colors.onPrimary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
