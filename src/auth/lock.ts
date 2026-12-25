/**
 * App lock (Security_9): 4-digit PIN stored as a salted SHA-256, plus optional device biometrics
 * (Face Recognition / Fingerprint via expo-local-authentication). Checked on cold start.
 */
import { bytesToHex } from '@noble/hashes/utils.js';
import { getRandomBytes } from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

import { useSettings } from '@/store/settings';

import { hashPin } from '@/auth/lockHash';

export { hashPin };

export function savePin(pin: string) {
  const salt = bytesToHex(getRandomBytes(16));
  useSettings.getState().setPin(hashPin(pin, salt), salt);
}

export function clearPin() {
  useSettings.getState().setPin('', '');
}

export function checkPin(pin: string): boolean {
  const { pinHash, pinSalt } = useSettings.getState();
  return !!pinHash && hashPin(pin, pinSalt) === pinHash;
}

export type Biometric = 'face' | 'fingerprint';

/** true when this device has the sensor and the user enrolled at least one face / finger */
export async function biometricAvailable(kind: Biometric): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const [hw, enrolled, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);
  const want = kind === 'face' ? LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION : LocalAuthentication.AuthenticationType.FINGERPRINT;
  return hw && enrolled && types.includes(want);
}

export async function authenticateBiometric(reason: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason, disableDeviceFallback: true, cancelLabel: 'Cancel' });
  return r.success;
}

/** lock is active when Security is on and at least one method is set up */
export function lockEnabled(): boolean {
  const { security, pinHash } = useSettings.getState();
  return security.enabled && ((security.pin && !!pinHash) || security.face || security.fingerprint);
}

/** chats unlocked in this app session (Protected Chat) */
const unlockedChats = new Set<string>();
export const isChatUnlocked = (id: string) => unlockedChats.has(id);
export const unlockChat = (id: string) => unlockedChats.add(id);

/** any lock method configured (PIN or biometrics) — required before a chat can be protected */
export function hasLockMethod(): boolean {
  const { security, pinHash } = useSettings.getState();
  return (security.pin && !!pinHash) || security.face || security.fingerprint;
}
