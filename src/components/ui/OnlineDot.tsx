import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Presence } from '@/motion/kit';

/** iOS-style system green, slightly brighter in dark mode */
export const ONLINE_GREEN = { light: '#31C25A', dark: '#34C759' } as const;

/**
 * Green "online" dot on an avatar's bottom-right edge, ringed in the surface colour so it reads as
 * cut out of the avatar. Always mounted: it softly pops in / fades out when presence changes.
 */
export function OnlineDot({ on, avatar, ring, dark, style }: { on: boolean; avatar: number; ring: string; dark: boolean; style?: StyleProp<ViewStyle> }) {
  // ~27% of the avatar on list sizes, capped so big profile photos get a neat 20 px dot
  const d = Math.min(20, Math.max(10, Math.round(avatar * 0.27)));
  const border = d >= 16 ? 3 : 2;
  // sits on the circle's edge at 45°, not the square's corner
  const inset = Math.round(avatar * 0.146 - d / 2);
  return (
    <Presence show={on} from={0.4} duration={220} style={[styles.pos, { right: Math.max(-2, inset), bottom: Math.max(-2, inset) }, style]}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: d, height: d, borderRadius: d / 2, borderWidth: border, borderColor: ring, backgroundColor: dark ? ONLINE_GREEN.dark : ONLINE_GREEN.light }}
      />
    </Presence>
  );
}

const styles = StyleSheet.create({ pos: { position: 'absolute' } });
