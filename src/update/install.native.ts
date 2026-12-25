/**
 * Android: download the release APK into the app cache (progress → useUpdater), then hand it to
 * the system package installer through the FileSystem FileProvider (content:// URI + read grant).
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { AppState, Platform } from 'react-native';

import { compareVersions } from '@/data/changelog';
import { CURRENT_VERSION, useUpdater, type Release } from '@/update/updater';

const FLAG_GRANT_READ_URI_PERMISSION = 0x1;
const APK_MIME = 'application/vnd.android.package-archive';
const PREFIX = 'Veilchat-update-';

const st = () => useUpdater.getState();
let task: ReturnType<typeof File.createDownloadTask> | null = null;
let abort: AbortController | null = null;

const fileFor = (r: Release) => new File(Paths.cache, `${PREFIX}${r.version}.apk`);

function looksComplete(f: File, r: Release): boolean {
  if (!f.exists) return false;
  const size = f.size ?? 0;
  return r.size > 0 ? size === r.size : size > 1_000_000;
}

async function download(r: Release): Promise<File> {
  const dest = fileFor(r);
  if (looksComplete(dest, r)) return dest;
  if (dest.exists) dest.delete();
  abort = new AbortController();
  st().set({ phase: 'downloading', progress: r.size ? 0 : -1, received: 0, error: '' });
  let last = 0;
  task = File.createDownloadTask(r.apkUrl, dest, {
    signal: abort.signal,
    onProgress: ({ bytesWritten, totalBytes }) => {
      const total = totalBytes > 0 ? totalBytes : r.size;
      const now = Date.now();
      if (now - last < 150 && bytesWritten < total) return; // keep re-renders calm
      last = now;
      st().set({ received: bytesWritten, progress: total > 0 ? Math.min(1, bytesWritten / total) : -1 });
    },
  });
  try {
    await task.downloadAsync();
  } finally {
    task = null;
    abort = null;
  }
  if (!looksComplete(dest, r)) {
    if (dest.exists) dest.delete();
    throw new Error('incomplete');
  }
  st().set({ progress: 1, received: dest.size ?? r.size });
  return dest;
}

async function install(f: File): Promise<void> {
  st().set({ phase: 'installing' });
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: f.contentUri, type: APK_MIME, flags: FLAG_GRANT_READ_URI_PERMISSION });
  // the installer returned without replacing the app (cancelled / blocked): offer "Install" again
  if (AppState.currentState === 'active') st().set({ phase: 'ready' });
}

export async function downloadAndInstall(r: Release): Promise<void> {
  if (Platform.OS !== 'android') return;
  const phase = st().phase;
  if (phase === 'downloading' || phase === 'installing') return;
  try {
    const f = await download(r);
    st().set({ phase: 'ready' });
    await install(f);
  } catch (e) {
    const cancelled = (e as Error)?.name === 'AbortError' || /abort|cancel/i.test(String((e as Error)?.message));
    st().set({ phase: cancelled ? 'idle' : 'error', progress: 0, received: 0, error: cancelled ? '' : /incomplete/.test(String(e)) ? 'The download was interrupted. Please try again.' : 'Couldn’t download the update. Check your connection and try again.' });
  }
}

export function cancelDownload() {
  abort?.abort();
  task?.cancel();
}

export function cleanOldDownloads() {
  try {
    for (const item of new Directory(Paths.cache).list()) {
      if (!(item instanceof File) || !item.name.startsWith(PREFIX)) continue;
      const v = item.name.slice(PREFIX.length).replace(/\.apk$/i, '');
      if (compareVersions(v, CURRENT_VERSION) <= 0) item.delete();
    }
  } catch {
    // cache listing is best effort
  }
}
