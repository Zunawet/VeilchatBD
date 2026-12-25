/**
 * Cloud backup in Firebase Firestore (REST API + the signed-in user's ID token — no native SDK).
 *
 *   backups/{uid}              { v, at, key, n }       key = random 32-byte hex (created once)
 *   backups/{uid}/chunks/cNNN  { d }                   d   = part of base64(XChaCha20-Poly1305(key, snapshotJSON))
 *
 * Head + chunks are written in ONE commit, so a reader never sees a half-written backup.
 * Firestore security rules must restrict backups/{uid}/** to request.auth.uid == uid
 * (see docs/BACKUP.md). Because the key lives next to the data, this backup is protected by
 * the Firebase account + those rules (not end-to-end) — the relay backup is the E2E one.
 */
import { bytesToHex, hexToBytes, randomBytes } from '@noble/hashes/utils.js';

import { openText, sealedLength, sealText } from '@/backup/codec';
import { firebaseConfig, firebaseConfigured } from '@/auth/config';

/** Firestore document limit is 1 MiB; keep chunks well under it */
const CHUNK_CHARS = 800_000;
/** commit requests are capped at 10 MiB */
export const CLOUD_MAX_CHARS = 8 * CHUNK_CHARS;
/** trimSnapshot predicate: fits the cloud once compressed + encrypted */
export const fitsCloud = (json: string) => sealedLength(json) <= CLOUD_MAX_CHARS;
const TIMEOUT_MS = 20_000;

export type CloudResult<T> = { ok: true; value: T } | { ok: false; reason: 'unavailable' | 'auth' | 'network' | 'corrupt' };

const root = () => `projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const api = (path: string) => `https://firestore.googleapis.com/v1/${root()}${path}`;
const chunkName = (i: number) => `c${String(i).padStart(3, '0')}`;

type Fields = Record<string, { stringValue?: string; integerValue?: string }>;

async function call(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

function failure(status: number): CloudResult<never> {
  if (status === 401) return { ok: false, reason: 'auth' };
  // 403: Firestore not enabled for the project or rules deny; 404 on the database itself
  return { ok: false, reason: 'unavailable' };
}

type Head = { at: number; key: string; n: number };

async function getHead(token: string, uid: string): Promise<CloudResult<Head | null>> {
  const res = await call(token, api(`/backups/${uid}`));
  if (res.status === 404) {
    // 404 = "Document … not found" (no backup yet) — or "The database (default) does not exist …"
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    if (/database .*does not exist/i.test(body.error?.message ?? '')) return { ok: false, reason: 'unavailable' };
    return { ok: true, value: null };
  }
  if (!res.ok) return failure(res.status);
  const doc = (await res.json()) as { fields?: Fields };
  const f = doc.fields ?? {};
  const key = f.key?.stringValue ?? '';
  if (!/^[0-9a-f]{64}$/.test(key)) return { ok: false, reason: 'corrupt' };
  return { ok: true, value: { at: Number(f.at?.integerValue ?? 0), key, n: Number(f.n?.integerValue ?? 0) } };
}

/** Is cloud backup usable for this account? (Firestore enabled + rules allow it) */
export async function cloudStatus(token: string, uid: string): Promise<CloudResult<{ at: number } | null>> {
  if (!firebaseConfigured()) return { ok: false, reason: 'unavailable' };
  try {
    const h = await getHead(token, uid);
    return h.ok ? { ok: true, value: h.value ? { at: h.value.at } : null } : h;
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** Upload `json` (the caller trims it with `fitsCloud` first). */
export async function putCloudBackup(token: string, uid: string, json: string, at: number): Promise<CloudResult<number>> {
  if (!firebaseConfigured()) return { ok: false, reason: 'unavailable' };
  try {
    const head = await getHead(token, uid);
    if (!head.ok) return head;
    const keyHex = head.value?.key ?? bytesToHex(randomBytes(32));
    const blob = sealText(hexToBytes(keyHex), json);
    const n = Math.max(1, Math.ceil(blob.length / CHUNK_CHARS));
    const base = `${root()}/backups/${uid}`;
    const writes: object[] = [];
    for (let i = 0; i < n; i++) {
      writes.push({ update: { name: `${base}/chunks/${chunkName(i)}`, fields: { d: { stringValue: blob.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS) } } } });
    }
    for (let i = n; i < (head.value?.n ?? 0); i++) writes.push({ delete: `${base}/chunks/${chunkName(i)}` });
    writes.push({
      update: {
        name: base,
        fields: { v: { integerValue: '1' }, at: { integerValue: String(at) }, key: { stringValue: keyHex }, n: { integerValue: String(n) } },
      },
    });
    const res = await call(token, `https://firestore.googleapis.com/v1/${root()}:commit`, { method: 'POST', body: JSON.stringify({ writes }) });
    if (!res.ok) return failure(res.status);
    return { ok: true, value: blob.length };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** Download and decrypt the latest cloud backup; value null = this account has none. */
export async function getCloudBackup(token: string, uid: string): Promise<CloudResult<string | null>> {
  if (!firebaseConfigured()) return { ok: false, reason: 'unavailable' };
  try {
    const head = await getHead(token, uid);
    if (!head.ok) return head;
    if (!head.value) return { ok: true, value: null };
    const parts: string[] = [];
    for (let i = 0; i < head.value.n; i++) {
      const res = await call(token, api(`/backups/${uid}/chunks/${chunkName(i)}`));
      if (!res.ok) return res.status === 404 ? { ok: false, reason: 'corrupt' } : failure(res.status);
      const doc = (await res.json()) as { fields?: Fields };
      parts.push(doc.fields?.d?.stringValue ?? '');
    }
    return { ok: true, value: openText(hexToBytes(head.value.key), parts.join('')) };
  } catch (e) {
    return { ok: false, reason: e instanceof Error && e.name === 'AbortError' ? 'network' : 'corrupt' };
  }
}
