import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/**
 * The Veilchat mark redrawn as vectors (matches logo-mark@3x within anti-aliasing) so each bubble can
 * move on its own. Box 170 × 146.2 — same as the native splash image.
 */
export const MARK = { w: 170, h: 146.2 } as const;
/** front bubble body (light) and the visible part of the back bubble (dark), in mark units */
export const FRONT_BODY = { x: 0, y: 0, w: 117.7, h: 85 } as const;
export const BACK_VISIBLE = { x: 117.7, y: 32, w: 52, h: 84.7 } as const;

export const FRONT_PATH =
  'M6 0 H111.7 Q117.7 0 117.7 6 V79 Q117.7 85 111.7 85 H60 Q58 85 56.5 86.5 L29 113.3 Q26 115.5 26 112 V91 Q26 85 20 85 H6 Q0 85 0 79 V6 Q0 0 6 0 Z';
export const BACK_PATH =
  'M58 32 H163.7 Q169.7 32 169.7 38 V110.7 Q169.7 116.7 163.7 116.7 H150.5 Q144.5 116.7 144.5 122.7 V143.5 Q144.5 147 141.5 144.3 L114.8 117.9 Q113.6 116.7 111.5 116.7 H58 Q52 116.7 52 110.7 V38 Q52 32 58 32 Z';
export const FRONT_COLORS = ['#3CC2FE', '#06AAF5'] as const;
export const BACK_COLORS = ['#145CB0', '#0F498A'] as const;

export function FrontBubble() {
  return (
    <View style={styles.layer} pointerEvents="none">
      <Svg width={MARK.w} height={MARK.h} viewBox={`0 0 ${MARK.w} ${MARK.h}`}>
        <Defs>
          <LinearGradient id="wcFront" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={FRONT_COLORS[0]} />
            <Stop offset="1" stopColor={FRONT_COLORS[1]} />
          </LinearGradient>
        </Defs>
        <Path d={FRONT_PATH} fill="url(#wcFront)" />
      </Svg>
    </View>
  );
}

export function BackBubble() {
  return (
    <View style={styles.layer} pointerEvents="none">
      <Svg width={MARK.w} height={MARK.h} viewBox={`0 0 ${MARK.w} ${MARK.h}`}>
        <Defs>
          <LinearGradient id="wcBack" x1="0" y1="0.3" x2="1" y2="1">
            <Stop offset="0" stopColor={BACK_COLORS[0]} />
            <Stop offset="1" stopColor={BACK_COLORS[1]} />
          </LinearGradient>
        </Defs>
        <Path d={BACK_PATH} fill="url(#wcBack)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ layer: { position: 'absolute', left: 0, top: 0, width: MARK.w, height: MARK.h } });
