import { createElement, useCallback } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MediaStream } from 'react-native-webrtc';

type Props = { stream: MediaStream; mirror?: boolean; fit?: 'cover' | 'contain'; style?: StyleProp<ViewStyle>; zOrder?: number };

type MediaEl = { srcObject: unknown; play: () => Promise<void> };

/** binds a MediaStream to a <video>/<audio> element (callback ref → re-binds when the stream changes) */
function useBind(stream: MediaStream) {
  return useCallback(
    (el: MediaEl | null) => {
      if (!el) return;
      if (el.srcObject !== stream) el.srcObject = stream;
      el.play().catch(() => {});
    },
    [stream],
  );
}

/** Web: a plain <video> element bound to the MediaStream. */
export function VideoView({ stream, mirror, fit = 'cover', style }: Props) {
  const bind = useBind(stream);
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      {createElement('video', {
        ref: bind,
        autoPlay: true,
        playsInline: true,
        muted: true, // sound comes from AudioSink (keeps local video silent too)
        style: { width: '100%', height: '100%', objectFit: fit, transform: mirror ? 'scaleX(-1)' : undefined, backgroundColor: '#000' },
      })}
    </View>
  );
}

/** Web: plays a remote participant's audio. */
export function AudioSink({ stream }: { stream: MediaStream }) {
  const bind = useBind(stream);
  return createElement('audio', { ref: bind, autoPlay: true, style: { display: 'none' } });
}
