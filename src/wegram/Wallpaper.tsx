/**
 * Telegram-style chat background: soft 4-corner gradient (light: the classic green/yellow pastel,
 * dark: near-black like the Figma Dark "Telegram Chat") with a repeating doodle pattern.
 */
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, G, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useSvgId } from '@/hooks/useSvgId';

const DOODLES = [
  // paper plane
  'M10 22l22-10-8 22-4-8-10-4zM20 26l12-14',
  // heart
  'M62 16c-3-5-11-3-10 3 1 5 10 10 10 10s9-5 10-10c1-6-7-8-10-3z',
  // star
  'M100 8l3 7 7 .6-5.4 4.6 1.7 7-6.3-3.8-6.3 3.8 1.7-7L90 15.6l7-.6z',
  // chat bubble
  'M14 64c0-6 6-10 13-10s13 4 13 10-6 10-13 10c-2 0-3 0-5-1l-6 3 2-5c-2-2-4-4-4-7z',
  // smile
  'M72 52a10 10 0 1 0 .1 0zM67 64c2 2 3 3 5 3s3-1 5-3M68 58h.1M76 58h.1',
  // camera
  'M92 58h6l2-3h8l2 3h6v14H92zM104 65a3.5 3.5 0 1 0 .1 0z',
  // music note
  'M20 98V84l12-3v14M20 98a3 3 0 1 1-.1 0M32 95a3 3 0 1 1-.1 0',
  // cloud
  'M56 104h22a6 6 0 0 0 0-12 9 9 0 0 0-17-2 6 6 0 0 0-5 14z',
  // gift
  'M94 92h18v14H94zM92 87h22v5H92zM103 87v19M103 87c-2-5-8-5-7-1 1 2 7 1 7 1s6 1 7-1c1-4-5-4-7 1z',
];

function WallpaperImpl({ dark }: { dark: boolean }) {
  const id = useSvgId('wgwp');
  const ink = dark ? 'rgba(255,255,255,0.045)' : 'rgba(40,70,40,0.075)';
  const corners = dark
    ? (['#151816', '#101210', '#0B0C0B', '#121513'] as const)
    : (['#DBDDBB', '#D5D88D', '#88B884', '#6BA587'] as const);
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <RadialGradient id={`${id}-a`} cx="0%" cy="0%" r="90%">
          <Stop offset="0" stopColor={corners[0]} />
          <Stop offset="1" stopColor={corners[0]} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}-b`} cx="100%" cy="20%" r="80%">
          <Stop offset="0" stopColor={corners[1]} />
          <Stop offset="1" stopColor={corners[1]} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}-c`} cx="0%" cy="100%" r="85%">
          <Stop offset="0" stopColor={corners[2]} />
          <Stop offset="1" stopColor={corners[2]} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}-d`} cx="100%" cy="100%" r="80%">
          <Stop offset="0" stopColor={corners[3]} />
          <Stop offset="1" stopColor={corners[3]} stopOpacity="0" />
        </RadialGradient>
        <Pattern id={`${id}-p`} x="0" y="0" width="150" height="140" patternUnits="userSpaceOnUse">
          <G fill="none" stroke={ink} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            {DOODLES.map((d, i) => (
              <Path key={i} d={d} />
            ))}
          </G>
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={dark ? '#0E100E' : '#B9D3A0'} />
      <Rect width="100%" height="100%" fill={`url(#${id}-a)`} />
      <Rect width="100%" height="100%" fill={`url(#${id}-b)`} />
      <Rect width="100%" height="100%" fill={`url(#${id}-c)`} />
      <Rect width="100%" height="100%" fill={`url(#${id}-d)`} />
      <Rect width="100%" height="100%" fill={`url(#${id}-p)`} />
    </Svg>
  );
}

export const WgWallpaper = memo(WallpaperImpl);
