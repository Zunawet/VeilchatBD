import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useFrameWidth } from '@/hooks/useFrameWidth';
import { useTheme } from '@/theme/ThemeProvider';

type ViewRef = React.ComponentRef<typeof View>;

/**
 * Web: renders the app as a centered phone-width column (the Figma frame), so wide browser windows
 * don't stretch absolute layouts. Inside modals use `overlay backdrop={false}` (absolute, transparent;
 * the modal keeps its full-window scrim). Native: passthrough.
 */
export function WebFrame({ children, backdrop = true, overlay = false }: { children: ReactNode; backdrop?: boolean; overlay?: boolean }) {
  const { colors } = useTheme();
  const width = useFrameWidth();
  const column = useRef<ViewRef>(null);
  useForwardWheel(column, Platform.OS === 'web' && backdrop && !overlay);
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={[styles.outer, overlay ? StyleSheet.absoluteFill : null, backdrop ? { backgroundColor: colors.webBackdrop } : null]} pointerEvents="box-none">
      <View ref={column} style={[styles.inner, { width }]} pointerEvents="box-none">
        {children}
      </View>
    </View>
  );
}

/**
 * Desktop: the mouse wheel over the empty backdrop beside the column scrolls whatever list is in the
 * column at that height (otherwise the wheel "does nothing" unless the pointer is exactly over the list).
 */
function useForwardWheel(column: React.RefObject<ViewRef | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;
    const onWheel = (e: WheelEvent) => {
      const col = column.current as unknown as HTMLElement | null;
      if (!col || !(e.target instanceof Node) || col.contains(e.target)) return;
      const r = col.getBoundingClientRect();
      let el = document.elementFromPoint(r.left + r.width / 2, e.clientY);
      while (el && el !== col) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) {
          el.scrollBy({ top: e.deltaY, left: 0 });
          return;
        }
        el = el.parentElement;
      }
    };
    document.addEventListener('wheel', onWheel, { passive: true });
    return () => document.removeEventListener('wheel', onWheel);
  }, [column, enabled]);
}

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center' },
  inner: { flex: 1, overflow: 'hidden' },
});
