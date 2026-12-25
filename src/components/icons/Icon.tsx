import { memo } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { iconDefs, type IconName, type IconPath } from '@/components/icons/iconDefs';
import { useSvgId } from '@/hooks/useSvgId';

/** Default ink colour in the Figma icon sheet; replaced by `color` at render time. */
const SHEET_INK = '#2C2D3A';
/** Secondary (cut-out) colour in the Figma icon sheet; replaced by `secondaryColor`. */
const SHEET_SECONDARY = 'white';

type Props = {
  name: IconName;
  /** square box size for 24-grid Solar icons; extracted vectors default to their Figma size */
  size?: number;
  color?: string;
  secondaryColor?: string;
  /** keep the colours baked into the Figma vector (logos, flags, gradients) */
  original?: boolean;
};

function resolveFill(p: IconPath, color: string | undefined, secondary: string | undefined, original: boolean) {
  if (original) return p.fill ?? SHEET_INK;
  if (p.fill === undefined || p.fill === SHEET_INK) return color ?? SHEET_INK;
  if (p.fill === SHEET_SECONDARY) return secondary ?? p.fill;
  return p.fill;
}

function IconImpl({ name, size, color, secondaryColor, original = false }: Props) {
  const def = iconDefs[name];
  const [vw, vh] = def.viewBox;
  const scale = size !== undefined ? size / Math.max(vw, vh) : 1;
  const w = vw * scale;
  const h = vh * scale;
  const uid = useSvgId(name);
  return (
    <Svg width={w} height={h} viewBox={`0 0 ${vw} ${vh}`} pointerEvents="none">
      <Defs>
        {def.paths.map((p: IconPath, i: number) =>
          p.grad ? (
            <LinearGradient
              key={`g${i}`}
              id={`${uid}-g${i}`}
              x1={p.grad.x1}
              y1={p.grad.y1}
              x2={p.grad.x2}
              y2={p.grad.y2}
              gradientUnits="userSpaceOnUse">
              {p.grad.stops.map(([offset, c]: string[], j: number) => (
                <Stop key={j} offset={offset} stopColor={c} />
              ))}
            </LinearGradient>
          ) : null,
        )}
      </Defs>
      {def.paths.map((p: IconPath, i: number) => {
        const gradRef = p.grad ? `url(#${uid}-g${i})` : undefined;
        const isStroke = p.stroke !== undefined;
        const fill = isStroke ? 'none' : (p.grad && original ? gradRef : resolveFill(p, color, secondaryColor, original));
        const stroke = isStroke
          ? p.gradOn === 'stroke' && original
            ? gradRef
            : original
              ? p.stroke
              : color ?? p.stroke
          : undefined;
        return (
          <Path
            key={i}
            d={p.d}
            fill={fill}
            fillRule={p.fillRule}
            opacity={p.opacity}
            stroke={stroke}
            strokeWidth={p.strokeWidth}
            strokeLinecap={p.strokeLinecap ?? (isStroke ? 'round' : undefined)}
            strokeLinejoin={isStroke ? 'round' : undefined}
          />
        );
      })}
    </Svg>
  );
}

export const Icon = memo(IconImpl);
export type { IconName };
