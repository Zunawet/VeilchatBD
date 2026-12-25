/**
 * What a backup contains, and how it is put back.
 *
 * A snapshot holds the chat identity (incl. its secret key, so friends keep reaching the same
 * peer id), the profile, every friend / group row and the message history. Transient state
 * (typing, presence, unread on demo rows) is dropped. The profile photo is a small data URI on the
 * identity (older versions: a local file, embedded as base64); chat backgrounds are device-local.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { toB64 } from '@/backup/codec';
import { slotKey } from '@/accounts/slots';
import { ENGINE_STORAGE_KEYS } from '@/p2p/engine';
import { SNAPSHOT_VERSION, type Snapshot } from '@/backup/format';
import { useChats } from '@/store/chats';
import { loadSecret, useIdentity } from '@/store/identity';
import { useWegram } from '@/wegram/store';

/** embed the profile photo only below this size */
const AVATAR_MAX_BYTES = 600_000;

async function readAvatar(uri: string | undefined): Promise<string | undefined> {
  if (!uri || Platform.OS === 'web' || !uri.startsWith('file:')) return undefined;
  try {
    const f = new File(uri);
    if (!f.exists || (f.size ?? 0) > AVATAR_MAX_BYTES) return undefined;
    return toB64(await f.bytes());
  } catch {
    return undefined;
  }
}

/** null when there is nothing to back up yet (signed out / no identity) */
export async function takeSnapshot(): Promise<Snapshot | null> {
  const identity = useIdentity.getState().identity;
  const secret = await loadSecret();
  if (!identity || !secret) return null;
  const { chats, messages } = useChats.getState();
  const real = chats.filter((c) => !c.demo);
  const keep = new Set(real.map((c) => c.id));
  return {
    v: SNAPSHOT_VERSION,
    at: Date.now(),
    email: identity.email,
    secret,
    identity,
    avatarData: await readAvatar(identity.avatar),
    chats: real.map((c) => ({ ...c, typing: false, presence: 'offline' as const, background: c.background?.startsWith('data:') ? c.background : undefined })),
    messages: Object.fromEntries(Object.entries(messages).filter(([id]) => keep.has(id))),
    wegram: (() => {
      const w = useWegram.getState();
      return { saved: w.saved, pinned: w.pinned, archived: w.archived };
    })(),
  };
}

/** Replace this device's identity, friends, groups and messages with the snapshot. */
export async function applySnapshot(s: Snapshot): Promise<void> {
  let avatar = s.identity.avatar;
  if (s.avatarData) avatar = `data:image/jpeg;base64,${s.avatarData}`;
  else if (avatar && !avatar.startsWith('data:image/')) avatar = undefined;
  await AsyncStorage.multiRemove(ENGINE_STORAGE_KEYS.map((k) => slotKey(k)));
  await useIdentity.getState().restore({ ...s.identity, avatar }, s.secret);
  useChats.getState().load(
    s.chats.map((c) => ({ ...c, typing: false, presence: 'offline' })),
    s.messages,
  );
  if (s.wegram) useWegram.setState({ saved: s.wegram.saved ?? [], pinned: s.wegram.pinned ?? [], archived: s.wegram.archived ?? [] });
}

export { isSnapshot, trimSnapshot, type Snapshot } from '@/backup/format';
