import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { metrics } from '@/theme/metrics';
import { spacing } from '@/theme/tokens';

/**
 * Figma frames reserve 54dp for the status bar and ~34dp for the home indicator.
 * On devices we use whichever is larger: the Figma reserve or the real inset (+ breathing room).
 */
export function useFrameInsets() {
  const insets = useSafeAreaInsets();
  return {
    top: Math.max(insets.top + spacing[2], metrics.statusTop),
    /** extra offset to add to a Figma y-coordinate that was measured from the frame top */
    topShift: Math.max(insets.top + spacing[2], metrics.statusTop) - metrics.statusTop,
    bottom: insets.bottom,
  };
}
