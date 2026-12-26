/** GitHub release → update decision. Run with the other tests (tests/tsconfig.all.json). */
import { CURRENT_VERSION, fromGitHub, isNewer, pickApk, plainNotes, versionOf } from '../src/update/updater';

let ok = 0, fail = 0;
const t = (n: string, c: boolean) => { c ? ok++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const asset = (name: string, size = 90_000_000, state = 'uploaded') => ({ name, browser_download_url: `https://github.com/Zunawet/VeilchatBD/releases/download/v1.8.0/${name}`, size, state });
const rel = (over: Record<string, unknown> = {}) => ({ tag_name: 'v1.8.0', name: 'v1.8.0', body: '## What’s new\n- **Faster** chats\n- See [docs](https://x)\n![shot](a.png)', html_url: 'https://github.com/Zunawet/VeilchatBD/releases/tag/v1.8.0', published_at: '2026-12-30T00:00:00Z', draft: false, prerelease: false, assets: [asset('Veilchat-1.8.0.apk'), asset('Veilchat-1.8.0.apk.sha256', 90)], ...over });

t('current version from app.json', CURRENT_VERSION === '1.7.1');
t('tag v1.8.0 → 1.8.0', versionOf('v1.8.0') === '1.8.0');
t('tag V.2.0 → 2.0', versionOf('V.2.0') === '2.0');
t('tag 1.8.0-beta → 1.8.0', versionOf('1.8.0-beta') === '1.8.0');
t('newer minor', isNewer('1.8.0'));
t('newer patch', isNewer('1.7.2') && !isNewer('1.7.1') && !isNewer('1.7.0'));
t('same not newer', !isNewer('1.7.0'));
t('older not newer', !isNewer('1.6.0'));
t('1.10 > 1.9', isNewer('1.10.0', '1.9.9'));
t('garbage not newer', !isNewer('latest') && !isNewer(''));

t('pick the Veilchat apk', pickApk([asset('notes.txt'), asset('app-debug.apk'), asset('Veilchat-1.8.0.apk')])?.name === 'Veilchat-1.8.0.apk');
t('any apk when unnamed', pickApk([asset('release.apk')])?.name === 'release.apk');
t('ignore half-uploaded apk', pickApk([asset('Veilchat.apk', 1, 'starter')]) === null);
t('no apk → null', pickApk([asset('source.zip')]) === null);

const r = fromGitHub(rel() as never);
t('release parsed', !!r && r.version === '1.8.0' && r.apkName === 'Veilchat-1.8.0.apk' && r.size === 90_000_000);
t('notes cleaned', !!r && r.notes === 'What’s new\n• Faster chats\n• See docs');
t('pre-release ignored', fromGitHub(rel({ prerelease: true }) as never) === null);
t('draft ignored', fromGitHub(rel({ draft: true }) as never) === null);
t('release without apk ignored', fromGitHub(rel({ assets: [] }) as never) === null);
t('long notes trimmed', plainNotes(Array.from({ length: 30 }, (_, i) => `- line ${i}`).join('\n'), 5).split('\n').length === 6);

console.log(`${ok} passed, ${fail} failed`);
if (fail) process.exit(1);
