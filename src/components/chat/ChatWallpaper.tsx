import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/motion/config';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';
import { wallpaper as W } from '@/theme/wallpaper';

/**
 * Messenger-style chat wallpaper: a soft gradient with a repeating line-doodle pattern (bubbles,
 * hearts, stars, planes…) that drifts very slowly diagonally. One static SVG moved on the UI thread,
 * so it costs nothing per frame. Reduced motion → still.
 */
function ChatWallpaperImpl() {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const p = useSharedValue(0);
  const look = W[scheme];

  useEffect(() => {
    if (reduce) return;
    p.set(withRepeat(withTiming(1, { duration: W.drift, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(p);
  }, [p, reduce]);
  // one full tile per cycle → seamless loop
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -W.tile * p.value }, { translateY: -W.tile * p.value }] }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient colors={look.bg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {size.w > 0 ? (
        <Animated.View style={[styles.layer, { width: size.w + W.tile, height: size.h + W.tile }, style]}>
          <Svg width={size.w + W.tile} height={size.h + W.tile}>
            <Defs>
              <Pattern id="doodles" width={W.tile} height={W.tile} patternUnits="userSpaceOnUse">
                {DOODLES.map((d, i) => (
                  <G key={i} transform={`translate(${d.x} ${d.y}) rotate(${d.r} 12 12) scale(${d.s})`}>
                    <Path d={d.d} stroke={look.ink} strokeOpacity={look.inkOpacity} strokeWidth={1.6 / d.s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </G>
                ))}
              </Pattern>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#doodles)" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

export const ChatWallpaper = memo(ChatWallpaperImpl);

/** 24-unit line glyphs */
const G_ = {
  bubble: 'M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 10h10 M7 13h6',
  heart: 'M12 20s-7-4.5-9-9a4.5 4.5 0 0 1 9-2 4.5 4.5 0 0 1 9 2c-2 4.5-9 9-9 9z',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  plane: 'M22 2L11 13 M22 2l-7 20-4-9-9-4z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 14s1.5 2 4 2 4-2 4-2 M9 9.5h.01 M15 9.5h.01',
  note: 'M9 18V5l12-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  camera: 'M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  sparkle: 'M12 2c.8 5 2.2 6.6 7 7.5-4.8.9-6.2 2.5-7 7.5-.8-5-2.2-6.6-7-7.5 4.8-.9 6.2-2.5 7-7.5z',
  cloud: 'M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
};
const DOODLES = [
  { d: G_.bubble, x: 8, y: 10, r: -12, s: 1.1 },
  { d: G_.heart, x: 76, y: 6, r: 14, s: 0.9 },
  { d: G_.star, x: 138, y: 22, r: 8, s: 0.8 },
  { d: G_.plane, x: 40, y: 64, r: 0, s: 1 },
  { d: G_.smile, x: 112, y: 76, r: -10, s: 1 },
  { d: G_.note, x: 172, y: 92, r: 12, s: 0.85 },
  { d: G_.camera, x: 12, y: 130, r: 10, s: 0.95 },
  { d: G_.lock, x: 78, y: 140, r: -8, s: 0.85 },
  { d: G_.sparkle, x: 146, y: 150, r: 0, s: 0.9 },
  { d: G_.cloud, x: 186, y: 182, r: -6, s: 0.9 },
  { d: G_.heart, x: 20, y: 196, r: -18, s: 0.7 },
  { d: G_.bubble, x: 110, y: 200, r: 10, s: 0.8 },
];

const styles = StyleSheet.create({ layer: { position: 'absolute', left: 0, top: 0 } });
