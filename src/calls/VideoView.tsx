import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { RTCView, type MediaStream } from 'react-native-webrtc';

type Props = { stream: MediaStream; mirror?: boolean; fit?: 'cover' | 'contain'; style?: StyleProp<ViewStyle>; zOrder?: number };

/** Renders a local or remote call stream. */
export function VideoView({ stream, mirror, fit = 'cover', style, zOrder = 0 }: Props) {
  return <RTCView streamURL={stream.toURL()} mirror={mirror} objectFit={fit} zOrder={zOrder} style={[StyleSheet.absoluteFill, style]} />;
}

/** Native: remote audio plays automatically through WebRTC's audio device — nothing to render. */
export function AudioSink(_props: { stream: MediaStream }) {
  return null;
}
