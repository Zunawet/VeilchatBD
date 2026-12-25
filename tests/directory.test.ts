/** Email-directory proof rules (src/p2p/directory.ts proofStatus / proofValid / emailTag) + invite parsing. */
process.env.EXPO_PUBLIC_FIREBASE_API_KEY = 'test-key';
process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = 'your-firebase-project';

async function main() {
  const { proofValid, proofStatus, emailTag } = await import('../src/p2p/directory');
  const { parseInvite } = await import('../src/p2p/invite');
  let fail = 0;
  const t = (n: string, c: boolean) => {
    if (!c) fail++;
    console.log(c ? 'PASS' : 'FAIL', n);
  };
  const iat = 1_800_000_000;
  const base = { iss: 'https://securetoken.google.com/your-firebase-project', aud: 'your-firebase-project', email: 'John.Lennon@Example.com', email_verified: true, iat };
  t('verified email accepted (case-insensitive)', proofValid(base, 'john.lennon@example.com', iat + 10));
  t('unverified email rejected', !proofValid({ ...base, email_verified: false }, 'john.lennon@example.com', iat + 10));
  t('missing email_verified rejected', !proofValid({ ...base, email_verified: undefined }, 'john.lennon@example.com', iat + 10));
  t('different email rejected', !proofValid(base, 'paul@example.com', iat + 10));
  t('other project rejected', !proofValid({ ...base, aud: 'evil-proj', iss: 'https://securetoken.google.com/evil-proj' }, 'john.lennon@example.com', iat + 10));
  t('stale proof rejected (published > 1 h after iat)', !proofValid(base, 'john.lennon@example.com', iat + 3601 + 60));
  t('phone-only token rejected', !proofValid({ iss: base.iss, aud: base.aud, phone_number: '+8801712345678', iat }, 'john.lennon@example.com', iat));
  t('null claims rejected', !proofValid(null, 'john.lennon@example.com', iat));
  t('unverified listing accepted but marked unverified', proofStatus({ ...base, email_verified: false }, 'john.lennon@example.com', iat + 10)?.verified === false);
  t('verified listing marked verified', proofStatus(base, 'john.lennon@example.com', iat + 10)?.verified === true);
  t('unverified for another address still rejected', proofStatus({ ...base, email_verified: false }, 'paul@example.com', iat + 10) === null);
  t('unverified stale proof still rejected', proofStatus({ ...base, email_verified: false }, 'john.lennon@example.com', iat + 3700) === null);
  const { keysFromSecretHex } = await import('../src/p2p/crypto');
  const pk = Buffer.from(keysFromSecretHex('11'.repeat(32)).edPublic).toString('hex');
  t('invite: echat:// link', parseInvite(`echat://add/${pk}?n=Ann%20B`)?.name === 'Ann B');
  t('invite: web https link', parseInvite(`Chat with me https://8081-x.e2b.app/add/${pk}?n=Ann`)?.peerId === pk);
  t('invite: bare id', parseInvite(pk.toUpperCase())?.peerId === pk);
  t('invite: garbage rejected', parseInvite('https://x.com/add/123') === null);
  t('tag normalises case/space', emailTag(' John.Lennon@Example.com ') === emailTag('john.lennon@example.com'));
  t('tag differs per address', emailTag('a@b.co') !== emailTag('a@b.com'));
  t('tag hides the address', !emailTag('john.lennon@example.com').includes('john'));
  if (fail) process.exit(1);
}
void main();
