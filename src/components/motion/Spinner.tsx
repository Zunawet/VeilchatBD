import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { useSvgId } from '@/hooks/useSvgId';
import { metrics } from '@/theme/metrics';
import { motion } from '@/theme/motion';
import { gradients, palette } from '@/theme/tokens';

const S = metrics.spinner;
/** the white arc fades toward its tail so it reads as motion on a blue button */
const TAIL_LIGHT = 0.35;

/**
 * Brand loading spinner: a Gradient-Light-Blue arc that turns continuously (replaces the platform
 * ActivityIndicator so loading looks the same everywhere). `tone="light"` = white arc on blue buttons.
 */
export function Spinner({ size = 'md', tone = 'brand', label = 'Loading' }: { size?: 'sm' | 'md' | 'lg'; tone?: 'brand' | 'light'; label?: string }) {
  const px = S[size];
  const r = (px - S.stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  const gid = useSvgId('spin');
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withRepeat(withTiming(1, { duration: motion.spin, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(turn);
  }, [turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
  const [from, to] = tone === 'light' ? [palette.white, palette.white] : gradients.lightBlue.colors;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} style={{ width: px, height: px }}>
      <Animated.View style={[{ width: px, height: px }, style]}>
        <Svg width={px} height={px}>
          <Defs>
            <LinearGradient id={gid} x1={0} y1={0} x2={px} y2={px} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor={from} stopOpacity={tone === 'light' ? TAIL_LIGHT : 1} />
              <Stop offset={1} stopColor={to} />
            </LinearGradient>
          </Defs>
          <Circle cx={px / 2} cy={px / 2} r={r} stroke={`url(#${gid})`} strokeWidth={S.stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c * S.arc} ${c}`} />
        </Svg>
      </Animated.View>
    </View>
  );
}
