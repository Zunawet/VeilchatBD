/** Web / iOS: no APK install — the notice opens the release page instead (see updater.startUpdate). */
import type { Release } from '@/update/updater';

export async function downloadAndInstall(_r: Release): Promise<void> {}
export function cancelDownload() {}
export function cleanOldDownloads() {}
