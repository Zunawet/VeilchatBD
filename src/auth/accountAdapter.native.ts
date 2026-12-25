/**
 * Native adapter — @react-native-firebase/auth (reads google-services.json) + native Google Sign-In
 * (Play services account picker → Google ID token → Firebase credential).
 */
import { getApp, getApps, initializeApp } from '@react-native-firebase/app';
import { GoogleSignin, isErrorWithCode, isSuccessResponse } from '@react-native-google-signin/google-signin';
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  getAuth,
  getIdToken,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from '@react-native-firebase/auth';

import type { AccountAuth, AuthUser } from '@/auth/account';
import { googleWebClientId } from '@/auth/config';

type FirebaseUser = NonNullable<ReturnType<typeof getAuth>['currentUser']>;

function toUser(u: FirebaseUser): AuthUser {
  const google = u.providerData.some((p) => p.providerId === 'google.com');
  return { uid: u.uid, email: u.email ?? '', emailVerified: u.emailVerified, displayName: u.displayName ?? '', provider: google ? 'google' : 'password' };
}

let googleConfigured = false;
function configureGoogle() {
  if (googleConfigured) return;
  GoogleSignin.configure({ webClientId: googleWebClientId });
  googleConfigured = true;
}

/**
 * `name` = a named Firebase app for accounts in slots 2–5 (each keeps its own signed-in user). Named
 * apps are created at runtime from the default app's options (google-services.json).
 */
export function createAccountAdapter(_config?: unknown, name?: string): AccountAuth {
  if (!name) return adapterFor(getAuth());
  let real: Promise<AccountAuth> | null = null;
  const get = () =>
    (real ??= (async () => {
      const existing = getApps().find((a) => a.name === name);
      if (existing) return adapterFor(getAuth(existing));
      const o = getApp().options;
      const app = await initializeApp(
        { ...o, apiKey: o.apiKey ?? '', appId: o.appId ?? '', projectId: o.projectId ?? '', databaseURL: o.databaseURL ?? '', messagingSenderId: o.messagingSenderId ?? '', storageBucket: o.storageBucket ?? '' },
        name,
      );
      return adapterFor(getAuth(app));
    })());
  return {
    signIn: async (e, p) => (await get()).signIn(e, p),
    register: async (e, p) => (await get()).register(e, p),
    google: async () => (await get()).google(),
    sendPasswordReset: async (e) => (await get()).sendPasswordReset(e),
    sendVerification: async () => (await get()).sendVerification(),
    setDisplayName: async (n) => (await get()).setDisplayName(n),
    reload: async () => (await get()).reload(),
    current: async () => (await get()).current(),
    idToken: async () => (await get()).idToken(),
    signOut: async () => (await get()).signOut(),
  };
}

function adapterFor(auth: ReturnType<typeof getAuth>): AccountAuth {

  return {
    signIn: async (email, password) => toUser((await signInWithEmailAndPassword(auth, email, password)).user),
    register: async (email, password) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(user).catch(() => undefined);
      return toUser(user);
    },
    google: async () => {
      configureGoogle();
      try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        // always show the account chooser (a previous Google session would otherwise be reused silently)
        await GoogleSignin.signOut().catch(() => undefined);
        const res = await GoogleSignin.signIn();
        if (!isSuccessResponse(res)) return null;
        const token = res.data.idToken;
        if (!token) throw Object.assign(new Error('Google returned no ID token'), { code: 'DEVELOPER_ERROR' });
        const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
        return { user: toUser(cred.user), isNew: getAdditionalUserInfo(cred)?.isNewUser ?? false };
      } catch (e) {
        if (isErrorWithCode(e)) throw Object.assign(new Error(e.message), { code: String(e.code) });
        throw e;
      }
    },
    sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),
    sendVerification: async () => {
      if (auth.currentUser) await sendEmailVerification(auth.currentUser);
    },
    setDisplayName: async (name) => {
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name });
    },
    reload: async () => {
      if (!auth.currentUser) return null;
      await reload(auth.currentUser);
      return auth.currentUser ? toUser(auth.currentUser) : null;
    },
    current: async () => (auth.currentUser ? toUser(auth.currentUser) : null),
    idToken: async () => (auth.currentUser ? getIdToken(auth.currentUser, true) : null),
    signOut: async () => {
      await signOut(auth);
      if (googleConfigured) await GoogleSignin.signOut().catch(() => undefined);
    },
  };
}
