/**
 * Account sign-in for Veilchat: Firebase Authentication with Email/Password and Google.
 * Native builds use @react-native-firebase/auth (+ native Google Sign-In); the web preview uses
 * the firebase JS SDK. Both are behind this interface (see accountAdapter.ts / .native.ts).
 *
 * Firebase only proves WHO the user is (a Google-signed ID token with `email` + `email_verified`).
 * Messages never touch Firebase — they stay peer-to-peer (docs/PROTOCOL.md).
 */
import { activeSlot } from '@/accounts/slots';
import { createAccountAdapter } from '@/auth/accountAdapter';
import { firebaseConfig, firebaseConfigured } from '@/auth/config';

export type AuthProviderKind = 'password' | 'google';

export type AuthUser = {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  provider: AuthProviderKind;
};

export type GoogleResult = { user: AuthUser; isNew: boolean } | null;

export type AccountAuth = {
  signIn: (email: string, password: string) => Promise<AuthUser>;
  /** creates the account and sends the verification email */
  register: (email: string, password: string) => Promise<AuthUser>;
  /** null when the user closed the Google sheet */
  google: () => Promise<GoogleResult>;
  sendPasswordReset: (email: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  setDisplayName: (name: string) => Promise<void>;
  /** re-reads the user from Firebase (picks up a just-clicked verification link) */
  reload: () => Promise<AuthUser | null>;
  current: () => Promise<AuthUser | null>;
  /** fresh ID token (force refresh so `email_verified` is current) */
  idToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

export const PASSWORD_MIN = 8;

/**
 * One Firebase session per account slot (Settings → Account): slot 1 uses the default Firebase app,
 * slots 2–5 their own named apps (`veil-s<N>`), so every signed-in account keeps its session and
 * can refresh its directory listing / backups after a switch — without asking for the password.
 */
const adapters = new Map<number, AccountAuth>();
/** the slot an "Add account" sign-in is happening in (login / register / verify screens use it) */
let signInSlot: number | null = null;
export function setSignInSlot(slot: number | null) {
  signInSlot = slot;
}
export const currentSignInSlot = () => signInSlot ?? activeSlot();

/** null = this build has no Firebase config. Default: the account being signed in, else the active one. */
export function getAccount(slot: number = currentSignInSlot()): AccountAuth | null {
  if (!firebaseConfigured()) return null;
  let a = adapters.get(slot);
  if (!a) {
    a = createAccountAdapter(firebaseConfig, slot <= 1 ? undefined : `veil-s${slot}`);
    adapters.set(slot, a);
  }
  return a;
}

export { isEmail, normalizeEmail } from '@/utils/email';

/** true when the user closed the Google / popup sheet — not an error worth showing */
export function isCancel(e: unknown): boolean {
  const code = errorCode(e);
  return code.includes('popup-closed') || code.includes('cancelled-popup') || code === 'SIGN_IN_CANCELLED' || code === '12501';
}

function errorCode(e: unknown): string {
  return typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
}

/** Firebase / Google error → message shown under the form. */
export function accountErrorMessage(e: unknown): string {
  const code = errorCode(e);
  const message = e instanceof Error ? e.message : '';
  if (code.includes('invalid-email')) return 'This email address is not valid';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found') || code.includes('invalid-login-credentials'))
    return 'Email or password is incorrect';
  if (code.includes('email-already-in-use')) return 'An account with this email already exists. Log in instead';
  if (code.includes('weak-password') || code.includes('password-does-not-meet')) return `Use at least ${PASSWORD_MIN} characters`;
  if (code.includes('user-disabled')) return 'This account has been disabled';
  if (code.includes('account-exists-with-different-credential')) return 'This email is registered with a password. Log in with it';
  if (code.includes('too-many-requests')) return 'Too many attempts. Try again later';
  if (code.includes('operation-not-allowed')) return 'This sign-in method is not enabled yet';
  if (code.includes('unauthorized-domain')) return 'Google sign-in is not allowed on this website yet';
  if (code.includes('popup-blocked')) return 'Allow pop-ups to sign in with Google';
  if (code === 'DEVELOPER_ERROR' || code === '10' || message.includes('DEVELOPER_ERROR')) return 'Google sign-in is not set up for this app yet';
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') return 'Google Play services are required for Google sign-in';
  if (code.includes('network-request-failed') || code === '7') return 'No internet connection';
  return 'Something went wrong. Try again';
}
