import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { useSvgId } from '@/hooks/useSvgId';
import { gradients } from '@/theme/tokens';

type Props = {
  /** centre in frame coordinates */
  cx: number;
  cy: number;
  /** radius of the filled disc (Figma ellipse size / 2) */
  r: number;
  strokeWidth: number;
  stroke: string;
  /** solid fill, or null to use Gradient Light Blue (auth header disc, light mode) */
  fill: string | null;
};

/** Decorative disc with a centred stroke ring (Introduce "Ellipse", Login "Rectangle" r=470). */
export function Disc({ cx, cy, r, strokeWidth, stroke, fill }: Props) {
  const outer = r + strokeWidth / 2;
  const size = outer * 2;
  const g = gradients.lightBlue;
  const gid = useSvgId('disc');
  return (
    <Svg
      width={size}
      height={size}
      style={[styles.abs, { left: cx - outer, top: cy - outer }]}
      pointerEvents="none">
      <Defs>
        <LinearGradient id={gid} x1={g.start.x} y1={g.start.y} x2={g.end.x} y2={g.end.y}>
          <Stop offset={0} stopColor={g.colors[0]} />
          <Stop offset={1} stopColor={g.colors[1]} />
        </LinearGradient>
      </Defs>
      <Circle cx={outer} cy={outer} r={r} fill={fill ?? `url(#${gid})`} stroke={stroke} strokeWidth={strokeWidth} />
    </Svg>
  );
}

const styles = StyleSheet.create({ abs: { position: 'absolute' } });
