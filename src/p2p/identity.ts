import { ed25519, x25519 } from '@noble/curves/ed25519.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { getRandomBytes } from 'expo-crypto';

export type Identity = {
  /** Ed25519 public key (hex) — the canonical peer id */
  publicKey: string;
  /** X25519 public key (hex) derived from the Ed25519 key, used for encryption */
  boxPublicKey: string;
  displayName: string;
  /** Firebase sign-in email ('' if none) */
  email: string;
  /** true once Firebase reports email_verified (Google accounts, or the emailed link was opened) */
  emailVerified: boolean;
  /** Profile _ Edit: optional, shown to contacts (phone is sent in the hello profile) */
  phone?: string;
  gender?: Gender;
  /** ISO yyyy-mm-dd */
  birthday?: string;
  /** chosen profile photo (local uri / data uri) */
  avatar?: string;
  createdAt: number;
};

export type Gender = 'Male' | 'Female' | 'Other';
export const GENDERS: Gender[] = ['Male', 'Female', 'Other'];

export type IdentitySecret = { secretKey: string };

/** Generate a fresh Ed25519 identity; X25519 key is derived via the birational map. */
export function generateIdentity(displayName: string, email: string, emailVerified: boolean): { identity: Identity; secret: IdentitySecret } {
  const sk = getRandomBytes(32);
  const pk = ed25519.getPublicKey(sk);
  const boxPk = ed25519.utils.toMontgomery(pk);
  return {
    identity: {
      publicKey: bytesToHex(pk),
      boxPublicKey: bytesToHex(boxPk),
      displayName,
      email,
      emailVerified,
      createdAt: Date.now(),
    },
    secret: { secretKey: bytesToHex(sk) },
  };
}

export function boxSecretFrom(secret: IdentitySecret): Uint8Array {
  return ed25519.utils.toMontgomerySecret(hexToBytes(secret.secretKey));
}

export function sharedSecret(secret: IdentitySecret, peerBoxPublicKeyHex: string): Uint8Array {
  return x25519.getSharedSecret(boxSecretFrom(secret), hexToBytes(peerBoxPublicKeyHex));
}

/** Short, human-shareable peer id: first 8 + last 4 hex chars of the Ed25519 key. */
export function shortPeerId(publicKeyHex: string): string {
  return `${publicKeyHex.slice(0, 8)}…${publicKeyHex.slice(-4)}`;
}
