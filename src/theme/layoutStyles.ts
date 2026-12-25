import { StyleSheet } from 'react-native';

/** Shared structural styles (no visual values). */
export const layoutStyles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  /** the thin plus drawn as a cross (×). Put it on a View *inside* a Pressable — Pressable owns its transform (press scale). */
  cross: { transform: [{ rotate: '45deg' }] },
  absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});
