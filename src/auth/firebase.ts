/** Web (preview) adapter — firebase/auth + invisible reCAPTCHA. Native builds use firebase.native.ts. */
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, getIdToken, onAuthStateChanged, RecaptchaVerifier, signInWithPhoneNumber, signOut, type ConfirmationResult } from 'firebase/auth';

import type { PhoneVerifier } from '@/auth/verifier';

type Config = { apiKey: string; projectId: string; authDomain: string };

export function createFirebaseVerifier(config: Config): PhoneVerifier {
  const app = getApps()[0] ?? initializeApp({ apiKey: config.apiKey, projectId: config.projectId, authDomain: config.authDomain || `${config.projectId}.firebaseapp.com` });
  const auth = getAuth(app);
  let pending: ConfirmationResult | null = null;
  let captcha: RecaptchaVerifier | null = null;

  const captchaVerifier = (): RecaptchaVerifier => {
    captcha?.clear();
    const host = document.createElement('div');
    document.body.appendChild(host);
    captcha = new RecaptchaVerifier(auth, host, { size: 'invisible' });
    return captcha;
  };

  return {
    codeLength: 6,
    start: async (e164) => {
      pending = await signInWithPhoneNumber(auth, e164, captchaVerifier());
    },
    confirm: async (code) => {
      if (!pending) throw Object.assign(new Error('no pending verification'), { code: 'auth/session-expired' });
      const cred = await pending.confirm(code);
      return { idToken: await getIdToken(cred.user, true) };
    },
    onAutoVerified: () => () => undefined,
    currentIdToken: () =>
      new Promise((resolve) => {
        const off = onAuthStateChanged(auth, (user) => {
          off();
          if (!user?.phoneNumber) return resolve(null);
          const phone = user.phoneNumber;
          getIdToken(user, true).then((idToken) => resolve({ idToken, phone }), () => resolve(null));
        });
      }),
    signOut: () => signOut(auth),
  };
}
