#!/usr/bin/env node
// Plays a page in this session's own browser on a phone screen and shoots it at the seconds asked, so the agent that made
// it looks at what it made before it goes up on tiffin. Nothing leaves this machine.
//
//   node frames.mjs <page.html | built folder> [--at 1.5,6,12] [--ref clip.mp4] [--touch] [--out frames]
//
// It writes <out>/page-<t>s.png for each second, <out>/sheet.png (a contact sheet: the page, and with --ref the reference
// clip's frame at the same second beside it, via ffmpeg) and prints one JSON line: what the page threw, what it reached
// for that tiffin would refuse (it plays sandboxed: only its own files and the library hosts), and frames that are one
// colour or the same as the one before. It also writes <out>/words.txt, the words a person sees on the screen at each
// second, read alone, and gives each second the share of the screen that changed since the one before (moved), naming
// the stillest and the liveliest: they say where to look, never whether the page is good. Needs Node 18+ and Playwright (npm i -D playwright && npx playwright install chromium).
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const target = args.find((a, i) => !a.startsWith('--') && !['--at', '--ref', '--out'].includes(args[i - 1]));
if (!target || !existsSync(target)) { console.error('usage: node frames.mjs <page.html | folder> [--at 1.5,6,12] [--ref clip.mp4] [--touch] [--out frames]'); process.exit(2); }
const at = [...new Set((flag('--at') ?? '1.5,6,12').split(',').map(Number).filter((t) => Number.isFinite(t) && t >= 0))].sort((a, b) => a - b).slice(0, 12);
const out = resolve(flag('--out') ?? 'frames'), ref = flag('--ref'), touch = args.includes('--touch');
mkdirSync(out, { recursive: true });

// The libraries a tiffin page may load (publish_page): anything else is refused where it plays.
const LIBS = ['cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com', 'esm.sh', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm' };
const root = statSync(target).isDirectory() ? resolve(target) : resolve(target, '..');
const entry = statSync(target).isDirectory() ? 'index.html' : resolve(target).slice(root.length + 1);
const server = createServer((q, r) => {
  const p = resolve(root, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!(p === root || p.startsWith(root + sep)) || !existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': TYPES[extname(p).toLowerCase()] ?? 'application/octet-stream' }).end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const origin = `http://127.0.0.1:${server.address().port}`;

let chromium;
// Playwright where the session has it: the project's own, or one installed globally (NODE_PATH, which import() ignores).
for (const load of [() => import('playwright'), async () => createRequire(join(process.cwd(), 'x.js'))('playwright'), async () => createRequire(import.meta.url)('playwright')]) { try { ({ chromium } = await load()); break; } catch { /* the next place */ } }
if (!chromium) { console.error('Playwright is missing: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const thrown = [], refused = new Set();
page.on('pageerror', (e) => thrown.push(String(e.message ?? e).slice(0, 240)));
page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR_(FAILED|BLOCKED)/.test(m.text())) thrown.push(m.text().slice(0, 240)); });
// Whether the page's clock can be sought: it listens for tiffinseek (tk.scrub, direct-3d's play, or its own).
await page.addInitScript(() => { const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, ...rest) { if (type === 'tiffinseek') window.__sought = true; return add.call(this ?? window, type, ...rest); }; });
await page.route('**/*', (r) => {
  const u = new URL(r.request().url());
  if (u.origin === origin || ['data:', 'blob:'].includes(u.protocol) || LIBS.includes(u.host)) return r.continue();
  refused.add(u.host); return r.abort();
});
await page.goto(`${origin}/${entry}`, { waitUntil: 'load', timeout: 30_000 });
// The words a person sees now: text that is shown, not hidden or faded out, and inside the phone's screen.
const seen = () => {
  const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent.replace(/\s+/g, ' ').trim(), el = n.parentElement;
    if (!text || !el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    if ([...r.getClientRects()].some((b) => b.width > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth)) out.push(text);
  }
  return out.join(' ').slice(0, 1200);
};
const t0 = Date.now(), frames = [];
let last = null;
for (const t of at) {
  // A page whose clock can be sought is given a moment to load, then held at the second; any other is played for real until then.
  const sought = await page.evaluate(() => window.__sought === true);
  const wait = (sought ? Math.min(t, 1.5) : t) * 1000 - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  if (sought) await page.evaluate((s) => { dispatchEvent(new Event('tiffinhold')); dispatchEvent(new CustomEvent('tiffinseek', { detail: { t: s } })); }, t);
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 120)))));
  const file = join(out, `page-${t}s.png`), png = await page.screenshot({ path: file });
  const hash = createHash('sha1').update(png).digest('hex'), words = await page.evaluate(seen);
  frames.push({ at: t, played_s: Math.round((Date.now() - t0) / 100) / 10, file, one_colour: png.length < 12_000, same_as_before: hash === last, words });
  last = hash;
}
if (touch) {
  const box = await page.evaluate(() => { let best = null, area = 0; for (const e of document.querySelectorAll('*')) { const s = getComputedStyle(e), b = e.getBoundingClientRect(); if ((e.tagName === 'CANVAS' || s.touchAction === 'none') && b.width * b.height > area) { area = b.width * b.height; best = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; } } return best; });
  if (box) { await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 40, { steps: 12 }); await page.waitForTimeout(500); }
  // Shot with the finger still down, at the last second asked, then again once it is let go and the page goes on.
  const under = join(out, 'page-touching.png'); await page.screenshot({ path: under });
  frames.push({ at: 'finger down', touched: Boolean(box), file: under });
  if (box) await page.mouse.up();
  await page.evaluate((t) => { if (window.__sought) dispatchEvent(new CustomEvent('tiffinresume', { detail: { t } })); }, at.at(-1) ?? 0);
  if (box) await page.waitForTimeout(500);
  const file = join(out, 'page-touched.png'); await page.screenshot({ path: file });
  frames.push({ at: 'after a drag', touched: Boolean(box), file });
}
// How much of the screen changed since the second before: each shot drawn small, a pixel counted when a channel moved
// more than 16 of 255 (grain and dithering are not change).
const shots = frames.filter((f) => typeof f.at === 'number');
const cmp = await browser.newPage();
const moved = await cmp.evaluate(async (urls) => {
  const px = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = new OffscreenCanvas(98, 212), g = c.getContext('2d'); g.drawImage(i, 0, 0, 98, 212); return g.getImageData(0, 0, 98, 212).data; };
  const all = []; for (const u of urls) all.push(await px(u));
  return all.map((d, k) => { if (!k) return null; const p = all[k - 1]; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(Math.abs(d[i] - p[i]), Math.abs(d[i + 1] - p[i + 1]), Math.abs(d[i + 2] - p[i + 2])) > 16) n++; return Math.round(n / (d.length / 4) * 1000) / 1000; });
}, shots.map((f) => `data:image/png;base64,${readFileSync(f.file).toString('base64')}`));
await cmp.close();
shots.forEach((f, k) => { f.moved = moved[k]; });
const ranked = shots.filter((f) => f.moved !== null).sort((a, b) => a.moved - b.moved);
const stillest = ranked[0]?.at ?? null, liveliest = ranked.at(-1)?.at ?? null;
writeFileSync(join(out, 'words.txt'), shots.map((f) => `${f.at} s: ${f.words}\n`).join(''));
// The reference clip at the same seconds, where one is given and ffmpeg is here.
const refs = [];
if (ref) for (const t of at) {
  const file = join(out, `ref-${t}s.png`);
  try { execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', ref, '-frames:v', '1', file]); refs.push({ at: t, file }); } catch { refs.push({ at: t, file: null }); }
}
// One sheet to look at: each second as a column, the page under the reference.
const img = (f) => (f && existsSync(f) ? `data:image/png;base64,${readFileSync(f).toString('base64')}` : '');
const cols = frames.map((f) => { const r = refs.find((x) => x.at === f.at); return `<figure>${r ? `<img class=ref src="${img(r.file)}">` : ''}<img src="${img(f.file)}"><figcaption>${typeof f.at === 'number' ? f.at + ' s' : f.at}</figcaption></figure>`; }).join('');
const sheet = await browser.newPage({ viewport: { width: 400 * frames.length, height: 900 } });
await sheet.setContent(`<style>body{margin:0;background:#111;display:flex;gap:10px;padding:10px;font:14px system-ui;color:#ccc}figure{margin:0;width:390px}img{width:390px;display:block;margin-bottom:6px}figcaption{text-align:center}</style>${cols}`);
await sheet.screenshot({ path: join(out, 'sheet.png'), fullPage: true });
await browser.close(); server.close();
writeFileSync(join(out, 'report.json'), JSON.stringify({ thrown, refused: [...refused], frames, refs, stillest, liveliest }, null, 2));
console.log(JSON.stringify({ sheet: join(out, 'sheet.png'), words: join(out, 'words.txt'), thrown: thrown.slice(0, 8), would_be_refused_on_tiffin: [...refused], frames: frames.map(({ file, ...f }) => f), stillest, liveliest }));
