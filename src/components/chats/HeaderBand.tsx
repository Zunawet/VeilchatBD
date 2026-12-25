import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameWidth } from '@/hooks/useFrameWidth';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useFrameInsets } from '@/hooks/useInsets';
import { useSvgId } from '@/hooks/useSvgId';
import { useTheme } from '@/theme/ThemeProvider';
import { metrics } from '@/theme/metrics';
import { layers, palette, shadows } from '@/theme/tokens';

const C = metrics.chats;
/** paint70: white 0% @81.5% → white 20% @100% along the band diagonal */
const GLOSS_START = 0.815;
const GLOSS_OPACITY = 0.2;

/** "BG" — blue-600 band (Shadow-3) + glossy overlay with 50 bottom-right radius (Shadow-1). */
export function HeaderBand({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const width = useFrameWidth();
  const { topShift } = useFrameInsets();
  const h = C.band + topShift;
  const r = C.bandCornerRadius;
  const gid = useSvgId('gloss');
  return (
    <View style={[styles.band, { height: h }]}>
      <View style={[styles.fill, styles.bandBg, { backgroundColor: colors.headerBand }]} />
      <View style={[styles.overlay, { borderBottomRightRadius: r }]}>
        <Svg width={width} height={h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={gid} x1={0} y1={0} x2={width} y2={h} gradientUnits="userSpaceOnUse">
              <Stop offset={GLOSS_START} stopColor={palette.white} stopOpacity={0} />
              <Stop offset={1} stopColor={palette.white} stopOpacity={GLOSS_OPACITY} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={h} fill={colors.headerBand} />
          <Rect x={0} y={0} width={width} height={h} fill={`url(#${gid})`} />
        </Svg>
      </View>
      <View style={[styles.row, { top: C.headerCenter + topShift }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { zIndex: layers.band },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bandBg: { boxShadow: shadows.s3 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  row: { position: 'absolute', left: 0, right: 0, height: 0, justifyContent: 'center' },
});
