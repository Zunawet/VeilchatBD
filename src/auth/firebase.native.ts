/** Native adapter — @react-native-firebase/auth (google-services.json; Play Integrity + SMS auto-retrieval on Android). */
import { getAuth, getIdToken, onAuthStateChanged, signInWithPhoneNumber, signOut } from '@react-native-firebase/auth';

import type { PhoneVerifier } from '@/auth/verifier';

type Pending = Awaited<ReturnType<typeof signInWithPhoneNumber>>;

export function createFirebaseVerifier(): PhoneVerifier {
  const auth = getAuth();
  let pending: Pending | null = null;
  let expected = '';

  return {
    codeLength: 6,
    start: async (e164) => {
      expected = e164;
      pending = await signInWithPhoneNumber(auth, e164);
    },
    confirm: async (code) => {
      if (!pending) throw Object.assign(new Error('no pending verification'), { code: 'auth/session-expired' });
      const cred = await pending.confirm(code);
      if (!cred?.user) throw Object.assign(new Error('no user'), { code: 'auth/invalid-verification-code' });
      return { idToken: await getIdToken(cred.user, true) };
    },
    onAutoVerified: (cb) =>
      onAuthStateChanged(auth, (user) => {
        if (!user || !expected || user.phoneNumber !== expected) return;
        void getIdToken(user, true).then(cb);
      }),
    currentIdToken: async () => {
      const user = auth.currentUser;
      if (!user?.phoneNumber) return null;
      return { idToken: await getIdToken(user, true), phone: user.phoneNumber };
    },
    signOut: () => signOut(auth),
  };
}
