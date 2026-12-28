// Tiffin TV's local bundle and unsigned Samsung Tizen widget (tv/tizen/):
//
//   npm run build:tv-wgt        (TV_API_ORIGIN=https://staging.tiffin.club by default)
//
// 1. Builds the TV shell alone for file:// (`vite build --mode tvwgt`): dist-tvwgt/tv.html + ./assets/tv-*.js, *.css —
//    every address relative, and the app's origin baked in (tvData.ts API_ORIGIN); none of the app's bundle or styles.
// 2. Copies it into tv/tizen/ (tv.html and assets/), next to config.xml and icon.png.
// 3. Packs tv/tizen/ (config.xml, icon.png, tv.html, assets/**) into an unsigned .wgt — a plain zip, no signature: the
//    signing is done on the PC with Tizen Studio's certificate profile (`tizen package -t wgt -s <profile> -- tv/tizen`).
//
// The widget is a local bundle now: the whole shell boots from the package in a moment (no network for its own files), and
// only the API, the play frames and the phone's pair page are asked of the app origin.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const shell = new URL('..', import.meta.url).pathname;            // app-shell/
const repo = new URL('../..', import.meta.url).pathname;          // the repository
const dist = join(shell, 'dist-tvwgt');
const tizen = join(repo, 'tv/tizen');
const out = join(repo, 'tv', 'TiffinTV-unsigned.wgt');

const log = (m) => console.log('[tv-wgt] ' + m);

// 1. the TV shell, for file://
const vite = join(shell, 'node_modules/vite/bin/vite.js');
const built = spawnSync(process.execPath, [vite, 'build', '--mode', 'tvwgt'], { cwd: shell, stdio: 'inherit', env: { ...process.env, TV_API_ORIGIN: process.env.TV_API_ORIGIN || 'https://staging.tiffin.club' } });
if (built.status !== 0) { console.error('[tv-wgt] vite build --mode tvwgt failed'); process.exit(built.status ?? 1); }
if (!existsSync(join(dist, 'tv.html'))) { console.error('[tv-wgt] dist-tvwgt/tv.html was not built'); process.exit(1); }

// 2. into tv/tizen/ (clean the copied bundle first, so no asset of an earlier build stays)
for (const f of ['tv.html', 'assets']) rmSync(join(tizen, f), { recursive: true, force: true });
mkdirSync(tizen, { recursive: true });
writeFileSync(join(tizen, 'tv.html'), readFileSync(join(dist, 'tv.html')));
const copyDir = (from, to) => {
  mkdirSync(to, { recursive: true });
  for (const e of readdirSync(from, { withFileTypes: true })) {
    if (e.isDirectory()) copyDir(join(from, e.name), join(to, e.name));
    else writeFileSync(join(to, e.name), readFileSync(join(from, e.name)));
  }
};
copyDir(join(dist, 'assets'), join(tizen, 'assets'));

// Its own files must stay inside the package: no root-absolute /assets/ (file:// would point at the disk's root).
const html = readFileSync(join(tizen, 'tv.html'), 'utf8');
if (/(?:src|href)="\/(?!\/)/.test(html)) { console.error('[tv-wgt] tv.html names a root-absolute file; the local bundle must use ./'); process.exit(1); }

// 3. the unsigned .wgt: a stored (uncompressed) zip of config.xml, icon.png, tv.html and assets/**
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = join(dir, e.name), rel = relative(tizen, p).split(sep).join('/');
    if (e.isDirectory()) walk(p);
    else if (rel === 'assets' || rel.startsWith('assets/') || rel === 'tv.html' || rel === 'config.xml' || rel === 'icon.png') files.push({ path: rel, data: readFileSync(p) });
  }
};
walk(tizen);
for (const need of ['config.xml', 'icon.png', 'tv.html']) if (!files.some((f) => f.path === need)) { console.error(`[tv-wgt] tv/tizen/${need} is missing`); process.exit(1); }

const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const DOS_TIME = 0, DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 26; // a fixed stamp: the same files make the same package
const locals = [], centrals = [];
let offset = 0;
for (const f of files) {
  const name = Buffer.from(f.path, 'utf8'), crc = crc32(f.data), size = f.data.length;
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8);
  local.writeUInt16LE(DOS_TIME, 10); local.writeUInt16LE(DOS_DATE, 12); local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(size, 18); local.writeUInt32LE(size, 22); local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(0, 10);
  central.writeUInt16LE(DOS_TIME, 12); central.writeUInt16LE(DOS_DATE, 14); central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(size, 20); central.writeUInt32LE(size, 24); central.writeUInt16LE(name.length, 28); central.writeUInt16LE(0, 30);
  central.writeUInt16LE(0, 32); central.writeUInt16LE(0, 34); central.writeUInt16LE(0, 36); central.writeUInt32LE(0, 38); central.writeUInt32LE(offset, 42);
  locals.push(local, name, f.data);
  centrals.push(central, name);
  offset += local.length + name.length + size;
}
const cen = Buffer.concat(centrals);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cen.length, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(0, 20);
const wgt = Buffer.concat([...locals, cen, end]);
writeFileSync(out, wgt);

const total = files.reduce((n, f) => n + f.data.length, 0);
log(`bundle: tv/tizen/tv.html + assets/ (${files.filter((f) => f.path.startsWith('assets/')).length} files, ${(total / 1024).toFixed(0)} KB)`);
log(`wgt:    ${relative(repo, out)} (${files.length} files, ${(wgt.length / 1024).toFixed(0)} KB, sha256 ${createHash('sha256').update(wgt).digest('hex').slice(0, 12)})`);
log('sign & install on a TV: tizen package -t wgt -s <CERT_PROFILE> -- tv/tizen && tizen install -n <file>.wgt -t <TV>');
