import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/** salted SHA-256 of the app PIN (hex) */
export const hashPin = (pin: string, salt: string) => bytesToHex(sha256(utf8ToBytes(`${salt}:${pin}`)));
