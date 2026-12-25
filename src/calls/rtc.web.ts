/** Web build: the browser's WebRTC (same API surface the call manager uses). */
import type * as RN from 'react-native-webrtc';

type G = {
  RTCPeerConnection?: unknown;
  RTCIceCandidate?: unknown;
  RTCSessionDescription?: unknown;
  MediaStream?: unknown;
  navigator?: { mediaDevices?: unknown };
};
const g = globalThis as unknown as G;

export const RTCPeerConnection = g.RTCPeerConnection as typeof RN.RTCPeerConnection;
export const RTCIceCandidate = g.RTCIceCandidate as typeof RN.RTCIceCandidate;
export const RTCSessionDescription = g.RTCSessionDescription as typeof RN.RTCSessionDescription;
export const MediaStream = g.MediaStream as typeof RN.MediaStream;
export const mediaDevices = g.navigator?.mediaDevices as typeof RN.mediaDevices;
export const rtcSupported = !!g.RTCPeerConnection && !!g.navigator?.mediaDevices;
