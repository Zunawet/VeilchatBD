/**
 * In-app updates from GitHub Releases.
 *
 * Publishing a normal (not pre-release, not draft) release on the repo with an .apk attached and a
 * tag newer than this app's version (e.g. `v1.8.0`) makes every phone show the update notice.
 * "Update" downloads the APK with a progress bar, then opens Android's installer. Android always
 * shows one "Install"/"Update" confirmation for apps outside the Play Store; the first time it
 * also asks to allow installs from Veilchat. The installer only accepts the APK if it's signed
 * with the same key as the installed app, and keeps all data.
 *
 * Checks run quietly ~10 s after start and then at most every 6 h when the app comes back to the
 * front. GitHub's API allows 60 anonymous requests per hour per IP; when that's used up (many
 * phones behind one mobile-network IP) we fall back to the public release pages.
 */
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { compareVersions } from '@/data/changelog';
import * as installer from '@/update/install';

/** GitHub repo holding the releases (owner/name) */
export const UPDATE_REPO = 'Zunawet/VeilchatBD';
export const CURRENT_VERSION = Constants.expoConfig?.version ?? '0.0.0';

export const CHECK_EVERY_MS = 6 * 60 * 60_000;
const SNOOZE_MS = 24 * 60 * 60_000;
const TIMEOUT_MS = 12_000;

export type Release = {
  version: string;
  tag: string;
  title: string;
  notes: string;
  apkUrl: string;
  apkName: string;
  /** bytes; 0 = unknown */
  size: number;
  pageUrl: string;
  publishedAt: string;
};

export type UpdatePhase = 'idle' | 'checking' | 'downloading' | 'ready' | 'installing' | 'error';

type State = {
  /** newest release when it's newer than this app (null = up to date / not checked) */
  latest: Release | null;
  phase: UpdatePhase;
  /** 0…1 while downloading (-1 = size unknown) */
  progress: number;
  received: number;
  error: string;
  /** notice on screen */
  open: boolean;
  // persisted
  lastCheck: number;
  snoozed: { version: string; until: number } | null;
  set: (p: Partial<State>) => void;
};

export const useUpdater = create<State>()(
  persist(
    (set) => ({
      latest: null,
      phase: 'idle',
      progress: 0,
      received: 0,
      error: '',
      open: false,
      lastCheck: 0,
      snoozed: null,
      set: (p) => set(p),
    }),
    { name: 'echat.updater', storage: createJSONStorage(() => AsyncStorage), partialize: ({ lastCheck, snoozed }) => ({ lastCheck, snoozed }) },
  ),
);

const st = () => useUpdater.getState();

/* ------------------------------------------------------------------ parsing */

export const versionOf = (tag: string) => tag.trim().replace(/^[vV]\.?/, '').replace(/[^0-9.].*$/, '');
export const isNewer = (version: string, than = CURRENT_VERSION) => /^\d+(\.\d+)*$/.test(version) && compareVersions(version, than) > 0;

/** GitHub markdown → plain lines for the notice (headings, bold, links, images, HTML removed) */
export function plainNotes(md: string, maxLines = 14): string {
  const lines = (md || '')
    .replace(/\r/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^!\[.*\]\(.*\)$/.test(l) && !/^<.*>$/.test(l) && !/^[-=*_]{3,}$/.test(l) && !/^\|/.test(l))
    .map((l) =>
      l
        .replace(/^#{1,6}\s*/, '')
        .replace(/^[-*+]\s+/, '• ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/(\*\*|__)(.*?)\1/g, '$2')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
  const cut = lines.slice(0, maxLines);
  if (lines.length > maxLines) cut.push('…');
  return cut.join('\n');
}

type GhAsset = { name: string; browser_download_url: string; size: number; state?: string };
type GhRelease = { tag_name: string; name: string | null; body: string | null; html_url: string; published_at: string; draft: boolean; prerelease: boolean; assets: GhAsset[] };

/** the APK to install: prefer one named like the app, then any .apk */
export function pickApk(assets: GhAsset[]): GhAsset | null {
  const apks = assets.filter((a) => /\.apk$/i.test(a.name) && (a.state ?? 'uploaded') === 'uploaded');
  return apks.find((a) => /veilchat/i.test(a.name) && !/debug/i.test(a.name)) ?? apks.find((a) => !/debug/i.test(a.name)) ?? apks[0] ?? null;
}

export function fromGitHub(r: GhRelease): Release | null {
  if (!r || r.draft || r.prerelease) return null;
  const apk = pickApk(r.assets ?? []);
  const version = versionOf(r.tag_name ?? '');
  if (!apk || !version) return null;
  return { version, tag: r.tag_name, title: (r.name || '').trim() || `Veilchat ${version}`, notes: plainNotes(r.body ?? ''), apkUrl: apk.browser_download_url, apkName: apk.name, size: apk.size || 0, pageUrl: r.html_url, publishedAt: r.published_at };
}

/* ------------------------------------------------------------------ network */

async function get(url: string, accept: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { headers: { Accept: accept }, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** api.github.com (notes + size); throws 'limited' when the hourly anonymous quota is used up */
async function viaApi(): Promise<Release | null> {
  const res = await get(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, 'application/vnd.github+json');
  if (res.status === 404) return null; // no releases yet
  if (res.status === 403 || res.status === 429) throw new Error('limited');
  if (!res.ok) throw new Error(`http ${res.status}`);
  return fromGitHub((await res.json()) as GhRelease);
}

/** Fallback without the API: /releases/latest redirects to the newest tag; its asset list is a small HTML page. */
async function viaPages(): Promise<Release | null> {
  if (Platform.OS === 'web') return null; // github.com pages don't allow cross-origin reads
  const res = await get(`https://github.com/${UPDATE_REPO}/releases/latest`, 'text/html');
  const m = /\/releases\/tag\/([^/?#]+)/.exec(res.url || '');
  if (!m) return null;
  const tag = decodeURIComponent(m[1]);
  const version = versionOf(tag);
  const html = await (await get(`https://github.com/${UPDATE_REPO}/releases/expanded_assets/${encodeURIComponent(tag)}`, 'text/html')).text();
  const names = [...html.matchAll(/href="(\/[^"]+\/releases\/download\/[^"]+\.apk)"/gi)].map((x) => x[1]);
  const pick = names.find((n) => /veilchat/i.test(n) && !/debug/i.test(n)) ?? names.find((n) => !/debug/i.test(n)) ?? names[0];
  if (!pick || !version) return null;
  const apkName = decodeURIComponent(pick.split('/').pop() || 'Veilchat.apk');
  return { version, tag, title: `Veilchat ${version}`, notes: '', apkUrl: `https://github.com${pick}`, apkName, size: 0, pageUrl: `https://github.com/${UPDATE_REPO}/releases/tag/${encodeURIComponent(tag)}`, publishedAt: '' };
}

export async function fetchLatest(): Promise<Release | null> {
  try {
    return await viaApi();
  } catch (e) {
    if (Platform.OS === 'web') throw e;
    return viaPages();
  }
}

/* ------------------------------------------------------------------ check */

let checking: Promise<CheckResult> | null = null;
export type CheckResult = 'update' | 'none' | 'offline';

/**
 * Look for a newer release. Quiet checks respect the 6 h spacing and a "Later" snooze; a manual
 * check (Settings → Check for updates) always shows the notice when there is an update.
 */
export function checkForUpdate(opts: { manual?: boolean } = {}): Promise<CheckResult> {
  if (checking) return checking;
  const { manual = false } = opts;
  if (!manual && Date.now() - st().lastCheck < CHECK_EVERY_MS && !st().latest) return Promise.resolve('none');
  checking = (async (): Promise<CheckResult> => {
    const busy = st().phase === 'downloading' || st().phase === 'installing';
    if (!busy) st().set({ phase: manual ? 'checking' : st().phase === 'error' ? 'idle' : st().phase });
    try {
      const r = await fetchLatest();
      st().set({ lastCheck: Date.now() });
      if (!r || !isNewer(r.version)) {
        if (!busy) st().set({ latest: null, phase: 'idle', open: false });
        return 'none';
      }
      const same = st().latest?.version === r.version;
      const snoozed = st().snoozed;
      const quiet = !manual && snoozed?.version === r.version && Date.now() < snoozed.until;
      st().set({ latest: r, phase: busy ? st().phase : same && st().phase === 'ready' ? 'ready' : 'idle', open: manual || !quiet || st().open });
      return 'update';
    } catch {
      if (!busy) st().set({ phase: 'idle' });
      return 'offline';
    } finally {
      checking = null;
    }
  })();
  return checking;
}

/** "Later": hide the notice for this version for a day (the Settings row stays) */
export function snoozeUpdate() {
  const l = st().latest;
  st().set({ open: false, snoozed: l ? { version: l.version, until: Date.now() + SNOOZE_MS } : null, error: st().phase === 'error' ? '' : st().error, phase: st().phase === 'error' ? 'idle' : st().phase });
}

export const showUpdate = () => st().latest && st().set({ open: true });

/* ------------------------------------------------------------------ download + install */

/** Settings row / notice button: download (or reuse) the APK and open the installer */
export async function startUpdate(): Promise<void> {
  const l = st().latest;
  if (!l) return;
  if (Platform.OS !== 'android') {
    await Linking.openURL(l.pageUrl).catch(() => undefined);
    return;
  }
  await installer.downloadAndInstall(l);
}

export function cancelDownload() {
  installer.cancelDownload();
}

/** remove downloaded APKs of versions that are already installed */
export function cleanOldDownloads() {
  if (Platform.OS !== 'android') return;
  try {
    installer.cleanOldDownloads();
  } catch {
    // best effort
  }
}

export const fmtMB = (bytes: number) => `${(bytes / 1048576).toFixed(bytes >= 10 * 1048576 ? 0 : 1)} MB`;
