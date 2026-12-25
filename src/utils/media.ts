import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Pick one image from the library and keep a private copy in the documents directory
 * (the picker returns a cache file the OS may delete). Returns null when cancelled.
 */
export async function pickImage(folder: string, aspect?: [number, number], replace?: string): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: !!aspect, aspect, quality: 0.7 });
  const asset = res.canceled ? undefined : res.assets[0];
  if (!asset) return null;
  if (Platform.OS === 'web') return asset.uri;
  const dir = new Directory(Paths.document, folder);
  if (!dir.exists) dir.create();
  const dest = new File(dir, `${Date.now()}.jpg`);
  new File(asset.uri).copy(dest);
  if (replace) deleteImage(replace, folder);
  return dest.uri;
}

/** delete a file created by pickImage (no-op for anything else) */
export function deleteImage(uri: string, folder: string) {
  if (Platform.OS === 'web') return;
  const dir = new Directory(Paths.document, folder);
  if (!uri.startsWith(dir.uri)) return;
  const f = new File(uri);
  if (f.exists) f.delete();
}
