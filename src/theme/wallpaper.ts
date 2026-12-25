import { palette } from '@/theme/tokens';

/** Chat wallpaper (not in Figma — messenger-style upgrade). Tile 240 px; one tile of drift per cycle. */
/** Outgoing bubble gradient (top-left → bottom-right; the tail takes the end colour). */
export const bubbleLook = {
  outGradient: [palette.blue[400], palette.blue[500], palette.blue[700]] as const,
  inShadow: '0px 1px 2px rgba(16, 24, 40, 0.10)',
  tailW: 9,
  tailH: 14,
  /** corner on bubbles that are not the last of their run (no tail) */
  runCorner: 6,
} as const;

export const wallpaper = {
  tile: 240,
  drift: 60_000,
  light: {
    bg: [palette.blue[50], palette.lightBlue[50], palette.neutral[50]] as const,
    ink: palette.blue[500],
    inkOpacity: 0.11,
  },
  dark: {
    bg: [palette.neutral[900], palette.blue[900], palette.neutral[900]] as const,
    ink: palette.lightBlue[500],
    inkOpacity: 0.09,
  },
} as const;
