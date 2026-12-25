/**
 * NOT USED since 2026-11-26 (Firebase SMS needs the paid Blaze plan; sign-in is Email/Password + Google,
 * see account.ts). Kept for a possible return of phone sign-in.
 *
 * Real SMS phone verification via Firebase Phone Auth (project your-firebase-project). Veilchat never
 * accepts a code it did not get from Firebase. Native: @react-native-firebase/auth
 * (Play Integrity, SMS auto-retrieval). Web preview: firebase/auth with invisible reCAPTCHA.
 * Without config the app registers the number as UNVERIFIED (never listed in the phone directory).
 */
import { firebaseConfig, firebaseConfigured } from '@/auth/config';
import { createFirebaseVerifier } from '@/auth/firebase';

export type PhoneVerifier = {
  /** digits in the provider's code (Firebase always sends 6) */
  codeLength: number;
  start: (e164: string) => Promise<void>;
  /** resolves with a Google-signed ID token proving ownership of the number */
  confirm: (code: string) => Promise<{ idToken: string }>;
  /** Android can read the SMS itself and sign in without the code being typed */
  onAutoVerified: (cb: (idToken: string) => void) => () => void;
  /** fresh token for the signed-in number (re-publishing the directory listing), or null */
  currentIdToken: () => Promise<{ idToken: string; phone: string } | null>;
  signOut: () => Promise<void>;
};

export { firebaseConfig } from '@/auth/config';

export function smsConfigured(): boolean {
  return firebaseConfigured();
}

/** Dev web only (automated two-browser tests): `?unverified=1` skips SMS. Compiled out of release builds. */
function devSkipSms(): boolean {
  return __DEV__ && typeof window !== 'undefined' && typeof window.location?.search === 'string' && new URLSearchParams(window.location.search).has('unverified');
}

let cached: PhoneVerifier | null | undefined;
/** null = no SMS provider configured in this build. */
export function getVerifier(): PhoneVerifier | null {
  if (cached === undefined) cached = smsConfigured() && !devSkipSms() ? createFirebaseVerifier(firebaseConfig) : null;
  return cached;
}

/** Firebase error code (auth/xyz) → message shown under the field. */
export function authErrorMessage(e: unknown): string {
  const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
  const message = e instanceof Error ? e.message : '';
  if (code.includes('invalid-verification-code') || code.includes('code-expired') || code.includes('session-expired')) return 'Code Invalid';
  if (code.includes('invalid-phone-number')) return 'This phone number is not valid';
  if (code.includes('too-many-requests') || code.includes('quota-exceeded')) return 'Too many attempts. Try again later';
  if (code.includes('billing-not-enabled') || message.includes('BILLING_NOT_ENABLED')) return 'SMS sign-in is not activated for this app yet';
  if (code.includes('operation-not-allowed') || message.includes('region enabled')) return 'SMS to this country is not enabled yet';
  if (code.includes('unauthorized-domain') || code.includes('app-not-authorized') || code.includes('captcha')) return 'This app is not authorised for SMS yet';
  if (code.includes('network-request-failed')) return 'No internet connection';
  return 'Could not send the code. Try again';
}
