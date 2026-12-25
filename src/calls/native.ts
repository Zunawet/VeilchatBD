/**
 * Typed wrapper over the local `modules/veil-calls` Android module. On web (and in tests) every call
 * is a safe no-op, so the rest of the call code never needs platform checks.
 */
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type CallAction = { action: 'answer' | 'decline' | 'open' | 'missed' | 'app'; id: string };

type VeilCallsNative = {
  takePendingAction(): CallAction | null;
  startListening(title: string | null, text: string | null): boolean;
  stopListening(): void;
  isListening(): boolean;
  setInCall(mic: boolean, camera: boolean): void;
  showIncoming(id: string, name: string, video: boolean, subtitle: string | null): void;
  hideIncoming(): void;
  showMissed(id: string, name: string, video: boolean): void;
  startRinging(): void;
  playTone(kind: 'ringback' | 'busy' | 'end'): void;
  stopRinging(): void;
  audioStart(speaker: boolean): void;
  audioSpeaker(on: boolean): void;
  audioStop(): void;
  setCallWindow(overLock: boolean, keepOn: boolean): void;
  isIgnoringBatteryOptimizations(): boolean;
  openBatterySettings(): void;
  canFullScreen(): boolean;
  addListener(event: 'onAction', l: (e: CallAction) => void): { remove(): void };
};

const mod: VeilCallsNative | null = Platform.OS === 'android' ? requireOptionalNativeModule<VeilCallsNative>('VeilCalls') : null;

const safe =
  <A extends unknown[], R>(fn: (m: VeilCallsNative, ...a: A) => R, fallback: R) =>
  (...a: A): R => {
    if (!mod) return fallback;
    try {
      return fn(mod, ...a);
    } catch {
      return fallback;
    }
  };

export const nativeCalls = {
  available: mod !== null,
  takePendingAction: safe((m) => m.takePendingAction(), null),
  startListening: safe((m, title?: string, text?: string) => m.startListening(title ?? null, text ?? null), false),
  stopListening: safe((m) => m.stopListening(), undefined),
  isListening: safe((m) => m.isListening(), false),
  setInCall: safe((m, mic: boolean, camera: boolean) => m.setInCall(mic, camera), undefined),
  showIncoming: safe((m, id: string, name: string, video: boolean, subtitle?: string) => m.showIncoming(id, name, video, subtitle ?? null), undefined),
  hideIncoming: safe((m) => m.hideIncoming(), undefined),
  showMissed: safe((m, id: string, name: string, video: boolean) => m.showMissed(id, name, video), undefined),
  startRinging: safe((m) => m.startRinging(), undefined),
  playTone: safe((m, kind: 'ringback' | 'busy' | 'end') => m.playTone(kind), undefined),
  stopRinging: safe((m) => m.stopRinging(), undefined),
  audioStart: safe((m, speaker: boolean) => m.audioStart(speaker), undefined),
  audioSpeaker: safe((m, on: boolean) => m.audioSpeaker(on), undefined),
  audioStop: safe((m) => m.audioStop(), undefined),
  setCallWindow: safe((m, overLock: boolean, keepOn: boolean) => m.setCallWindow(overLock, keepOn), undefined),
  isIgnoringBatteryOptimizations: safe((m) => m.isIgnoringBatteryOptimizations(), true),
  openBatterySettings: safe((m) => m.openBatterySettings(), undefined),
  canFullScreen: safe((m) => m.canFullScreen(), true),
  onAction(l: (e: CallAction) => void): () => void {
    if (!mod) return () => {};
    const sub = mod.addListener('onAction', l);
    return () => sub.remove();
  },
};
