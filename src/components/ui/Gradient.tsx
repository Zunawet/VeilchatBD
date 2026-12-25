import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { gradients } from '@/theme/tokens';

type Props = { kind?: keyof typeof gradients; style?: StyleProp<ViewStyle>; children?: ReactNode };

export function Gradient({ kind = 'lightBlue', style, children }: Props) {
  const g = gradients[kind];
  return (
    <LinearGradient colors={g.colors} start={g.start} end={g.end} style={style}>
      {children}
    </LinearGradient>
  );
}
