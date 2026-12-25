/**
 * Profile photo storage.
 *
 * The photo is kept as a small, self-contained JPEG data URI on the identity itself (≈20–40 KB):
 * no file paths that can go stale (web blob: URLs die on reload; device files are lost on
 * reinstall), it persists with the identity in AsyncStorage, it survives log out / log in, and it
 * rides along in backups (a separate relay event when the main backup is full — see backup/manager).
 */
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { useIdentity } from '@/store/identity';

/** longest acceptable data-URI payload (base64 chars) — fits one relay event with room to spare */
export const AVATAR_MAX_CHARS = 44_000;
const STEPS = [
  [320, 0.72],
  [256, 0.62],
  [192, 0.5],
] as const;

export const isPhotoData = (uri: string | undefined): uri is string => !!uri && uri.startsWith('data:image/');

/** Centre-crop to a square, shrink and re-encode any image into a JPEG data URI (null on failure). */
export async function toAvatarData(uri: string, w?: number, h?: number): Promise<string | null> {
  try {
    let width = w ?? 0;
    let height = h ?? 0;
    if (!width || !height) {
      const info = await manipulateAsync(uri, []);
      width = info.width;
      height = info.height;
    }
    const side = Math.floor(Math.min(width, height));
    if (side < 8) return null;
    const crop = { originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side };
    for (const [px, q] of STEPS) {
      const size = Math.min(px, side);
      const r = await manipulateAsync(uri, [{ crop }, { resize: { width: size, height: size } }], { base64: true, compress: q, format: SaveFormat.JPEG });
      if (r.base64 && r.base64.length <= AVATAR_MAX_CHARS) return `data:image/jpeg;base64,${r.base64}`;
    }
  } catch {
    /* unreadable / unsupported image */
  }
  return null;
}

/** Library picker → square crop → small data URI. null = cancelled; 'error' = the photo couldn't be used. */
export async function pickAvatar(): Promise<string | null | 'error'> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  const a = res.canceled ? undefined : res.assets[0];
  if (!a) return null;
  return (await toAvatarData(a.uri, a.width, a.height)) ?? 'error';
}

/** set a new photo and drop the old private file, if the previous version stored one */
export function setAvatar(data: string | undefined) {
  const { identity, update } = useIdentity.getState();
  const old = identity?.avatar;
  update({ avatar: data });
  if (old && old !== data) removeLegacyFile(old);
}

function removeLegacyFile(uri: string) {
  if (Platform.OS === 'web' || !uri.startsWith('file:') || !uri.includes('/profile/')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}

/**
 * Startup repair for photos saved by older versions: device files / oversized data URIs become a
 * small data URI; dead web blob: URLs and missing files are cleared (initials show instead).
 */
export async function migrateAvatar(): Promise<void> {
  const a = useIdentity.getState().identity?.avatar;
  if (!a || (isPhotoData(a) && a.length <= AVATAR_MAX_CHARS + 40)) return;
  if (a.startsWith('blob:')) return setAvatar(undefined);
  if (a.startsWith('file:')) {
    let exists = false;
    try {
      exists = new File(a).exists;
    } catch {
      exists = false;
    }
    if (!exists) return setAvatar(undefined);
  }
  const data = await toAvatarData(a);
  if (data && useIdentity.getState().identity?.avatar === a) setAvatar(data);
}
