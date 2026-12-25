import { Platform, useWindowDimensions } from 'react-native';

import { metrics } from '@/theme/metrics';

/** Width of the app column: the window on phones; on the web capped at the Figma frame width (centered). */
export function useFrameWidth(): number {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' ? Math.min(width, metrics.frame.width) : width;
}
