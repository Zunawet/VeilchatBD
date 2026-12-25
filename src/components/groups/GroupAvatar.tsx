import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import type { Chat } from '@/store/types';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { radius } from '@/theme/tokens';

const G = metrics.groups;

/** Groups_7 avatar stack: three overlapping circles (2px ring); the front one becomes "+N" for big groups. */
export function GroupAvatar({ group, me, size = G.stack }: { group: Chat; me?: string; size?: number }) {
  const { colors } = useTheme();
  const others = (group.members ?? []).filter((m) => m !== me);
  const shown = others.slice(0, 3);
  const extra = others.length - 2;
  const step = (G.step / G.stack) * size;
  const box = size + step * 2;
  return (
    <View style={{ width: box, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: Math.max(1, Math.min(3, others.length)) }, (_, i) => {
        const id = shown[i];
        const ring = { left: i * step, width: size, height: size, borderColor: colors.stackRing, zIndex: i };
        // the third circle shows "+N" when more than three other members
        if (i === 2 && others.length > 3) {
          return (
            <View key="more" style={[styles.circle, ring, { backgroundColor: colors.stackRing }]}>
              <Text variant="16/semiBold" color="textPrimary">
                +{extra}
              </Text>
            </View>
          );
        }
        return (
          <View key={id ?? `empty-${i}`} style={[styles.circle, ring]}>
            <Avatar name={id ? (group.memberNames?.[id] ?? '') : group.name} size={size - G.ring * 2} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { position: 'absolute', top: 0, borderWidth: G.ring, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
