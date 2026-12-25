/** Veilgram app mark: Telegram-blue disc with a paper plane (used on the switch card and hand-over screen). */
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useSvgId } from '@/hooks/useSvgId';

export const PLANE = 'M5.2 11.6l12.9-5c.6-.2 1.2.3 1 1l-2.2 10.4c-.2.7-1 1-1.6.6l-3.4-2.5-1.7 1.6c-.2.2-.7.1-.7-.3l.2-2.6 5.8-5.3c.2-.2 0-.4-.3-.3l-7.2 4.5-3-1c-.7-.3-.7-1.2 0-1.5z';

export function WgMark({ size = 64 }: { size?: number }) {
  const id = useSvgId('wgmark');
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#37BBFE" />
          <Stop offset="1" stopColor="#007DBB" />
        </LinearGradient>
      </Defs>
      <Rect width={24} height={24} rx={12} fill={`url(#${id})`} />
      <Path d={PLANE} fill="#FFFFFF" />
    </Svg>
  );
}
