/** Web (preview) adapter — firebase JS SDK. Native builds use accountAdapter.native.ts. */
import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  getAuth,
  getIdToken,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';

import type { AccountAuth, AuthUser } from '@/auth/account';

type Config = { apiKey: string; projectId: string; authDomain: string };

function toUser(u: User): AuthUser {
  const google = u.providerData.some((p) => p.providerId === 'google.com');
  return { uid: u.uid, email: u.email ?? '', emailVerified: u.emailVerified, displayName: u.displayName ?? '', provider: google ? 'google' : 'password' };
}

/** `name` = a named Firebase app for accounts in slots 2–5 (each keeps its own signed-in user) */
export function createAccountAdapter(config: Config, name?: string): AccountAuth {
  const options = { apiKey: config.apiKey, projectId: config.projectId, authDomain: config.authDomain || `${config.projectId}.firebaseapp.com` };
  const app = name ? (getApps().find((a) => a.name === name) ?? initializeApp(options, name)) : (getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(options));
  const auth = getAuth(app);
  const ready = new Promise<void>((resolve) => {
    const off = onAuthStateChanged(auth, () => {
      off();
      resolve();
    });
  });

  return {
    signIn: async (email, password) => toUser((await signInWithEmailAndPassword(auth, email, password)).user),
    register: async (email, password) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(user).catch(() => undefined);
      return toUser(user);
    },
    google: async () => {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      return { user: toUser(cred.user), isNew: getAdditionalUserInfo(cred)?.isNewUser ?? false };
    },
    sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),
    sendVerification: async () => {
      if (auth.currentUser) await sendEmailVerification(auth.currentUser);
    },
    setDisplayName: async (name) => {
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name });
    },
    reload: async () => {
      await ready;
      if (!auth.currentUser) return null;
      await reload(auth.currentUser);
      return toUser(auth.currentUser);
    },
    current: async () => {
      await ready;
      return auth.currentUser ? toUser(auth.currentUser) : null;
    },
    idToken: async () => {
      await ready;
      return auth.currentUser ? getIdToken(auth.currentUser, true) : null;
    },
    signOut: () => signOut(auth),
  };
}
