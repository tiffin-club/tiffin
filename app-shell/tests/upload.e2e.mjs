// A page's file put in Mine by hand, in a real browser over the real worker (web/src/UploadButton.tsx, src/connector/filein.ts):
// a 190 KB html and a zip chosen in Mine stand there under their own titles, a tap away; a film plays as it is; one shared by another app opens on
// its page; a file that is no page is told so.
//   node tests/upload.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8813, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `VAULT_SECRET:${randomBytes(32).toString('base64')}`, '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const work = (title, more = '') => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#31473a;color:#edf4f2;font:40px serif}</style></head><body><main>${title}</main>${more}</body></html>`;
const run = randomBytes(3).toString('hex'), BIG = `Bow ${run}`, ZIP = `Tides ${run}`, SHARED = `Rooms ${run}`, FILM = `Boats ${run}`;
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const shot = (n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/upload-${n}.png` }) : undefined);
  await p.goto(BASE + '/');
  for (const [path, body] of [['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]]) await p.evaluate(async ([path, body]) => { await fetch(path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(body) }); }, [path, body]);
  await p.goto(BASE + '/'); await p.locator('.tabs').getByRole('button', { name: 'Mine' }).click(); await p.waitForTimeout(900);
  const button = p.locator('.face[data-face="profile"] .mup input');

  // 1. With nothing in Mine yet, the button is there, 44 px, and on nothing else.
  const at = await p.locator('.mup').boundingBox();
  if (!at || at.width < 44 || at.height < 44) fail(`the button is ${JSON.stringify(at)}`);
  await button.setInputFiles({ name: 'bow.html', mimeType: 'text/html', buffer: Buffer.from(work(BIG, `<!--${'k'.repeat(190_000)}-->`)) });
  await p.locator('.mup[data-going]').waitFor(); await shot('going');
  const told = p.locator('.notice', { hasText: BIG }); await told.waitFor({ timeout: 40_000 }); await shot('up');
  await told.click(); await p.locator('.app[data-focus]').waitFor(); await p.waitForTimeout(900); await shot('plays');
  await p.evaluate(() => history.back()); await p.waitForTimeout(900);
  if (!(await p.locator('.mshelves .cover-name', { hasText: BIG }).count())) fail('it does not stand in Mine');

  // 2. A zip; its name in the zip's index.html.
  const files = [['dist/index.html', work(ZIP, '<script src="assets/a.js"></script>')], ['dist/assets/a.js', 'document.body.dataset.ran=1']];
  await button.setInputFiles({ name: 'site.zip', mimeType: 'application/zip', buffer: stored(files) });
  await p.locator('.notice', { hasText: ZIP }).waitFor({ timeout: 40_000 });

  // A film as it is: a page of the file's name that plays it, and a tap gives it its sound.
  await button.setInputFiles({ name: `${FILM.replace(/ /g, '_')}.mp4`, mimeType: 'video/mp4', buffer: readFileSync(process.env.FILM ?? new URL('./fixtures/look/loop.mp4', import.meta.url)) });
  const film = p.locator('.notice', { hasText: FILM }); await film.waitFor({ timeout: 40_000 }); await film.click(); await p.locator('.app[data-focus]').waitFor();
  const playing = async () => { for (const f of p.frames()) { const v = await f.evaluate(() => { const v = document.querySelector('video[src^="film."], video[aria-label]'); return v && v.readyState > 1 ? { paused: v.paused, muted: v.muted, at: v.currentTime } : null; }).catch(() => null); if (v) return v; } return null; };
  let v = null; for (let i = 0; i < 40 && !(v = await playing()); i++) await p.waitForTimeout(250);
  if (!v || v.paused || !v.muted) fail(`the film is ${JSON.stringify(v)}`);
  await p.waitForTimeout(1500); await shot('film'); // the card has opened over it by then
  await p.touchscreen.tap(195, 380); await p.waitForTimeout(500);
  if ((await playing())?.muted !== false) fail('a tap gave it no sound');
  await p.evaluate(() => history.back()); await p.waitForTimeout(900);

  // 3. No page: said, and nothing is on its way.
  await button.setInputFiles({ name: 'a.html', mimeType: 'text/html', buffer: Buffer.from('%PDF-1.7') });
  await p.locator('.notice', { hasText: 'Only an html file, a zip or a film' }).waitFor({ timeout: 15_000 }); await shot('no');
  if (await p.locator('.mup[data-going]').count()) fail('it still says it is on its way');

  // 4. As Android's share sheet sends it: a form with the file, opened as a page of the app. It leads to the page.
  await p.evaluate((html) => { const f = Object.assign(document.createElement('form'), { method: 'post', action: '/share', enctype: 'multipart/form-data' }), i = Object.assign(document.createElement('input'), { type: 'file', name: 'page' }), d = new DataTransfer(); d.items.add(new File([html], 'rooms.html', { type: 'text/html' })); i.files = d.files; f.append(i); document.body.append(f); f.submit(); }, work(SHARED));
  
  await p.waitForURL(/\?p=pg_/, { timeout: 40_000, waitUntil: 'commit' }); await p.waitForTimeout(2500); await shot('shared-plays');
  const names = await p.evaluate(async () => (await (await fetch('/api/mine/tiffins')).json()).tiffins.map((t) => t.subject));
  for (const n of [BIG, ZIP, FILM, SHARED]) if (names.filter((x) => x === n).length !== 1) fail(`${n} stands ${names.filter((x) => x === n).length} times in Mine`);
  console.log('upload ok: an html of 190 KB, a zip, a film and a shared file stand in Mine by their own titles');
} finally { await browser.close(); try { process.kill(-dev.pid); } catch { /* gone */ } }

/** A zip with its files stored as they are. */
function stored(files) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parts = [], list = []; let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), b = Buffer.from(text), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc(b);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(sum, 14); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(sum, 16); c.writeUInt32LE(b.length, 20); c.writeUInt32LE(b.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, b); list.push(c, n); at += 30 + n.length + b.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
