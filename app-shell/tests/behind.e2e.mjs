// Where a work has its own buttons at the foot, or is a game, the door to have it changed is not over it: it waits behind the ⋯
// (docs/INTERACTION_SPEC.md 4). There, someone a link brought has it by a finger, whole on the screen, and it opens the line.
//   vite build && node tests/behind.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://behind.test', bad = [];
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const gen = (n) => JSON.parse(readFileSync(new URL(`../src/play/${n}.gen.ts`, import.meta.url), 'utf8').match(/= (".*");\n$/)[1]);
const WORKS = { pg_0123456789ab: ['Planner', {}, true], pg_feed00000000: ['Sky Hop', { feat: { cat: 'games' } }, true], pg_c105ed000000: ['Kept as it is', {}, false] };
const html = `<!doctype html><html><head><script>${gen('bridge')}</script><meta name="viewport" content="width=device-width"></head><body style="margin:0;height:100vh;background:#23405a;color:#fff;font:600 24px system-ui"><h1 style="margin:80px 24px">A work</h1><button style="position:fixed;left:0;right:0;bottom:0;height:120px;font:inherit">Choose your plants</button></body></html>`;
const browser = await chromium.launch();
const open = async (id, viewport) => {
  const [title, more, may] = WORKS[id], ctx = await browser.newContext({ viewport, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' }), look = { title, tiffin: title, color: '#23405a', id, likes: 0, ...more };
  await ctx.route(BASE + '/**', async (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/api/pages/' + id) return r.fulfill({ json: { look } });
    if (p === `/api/pages/${id}/asks`) return r.fulfill({ json: { may, mine: [], beside: [], shown: [] } });
    if (p === '/api/feed') return r.fulfill({ json: { pages: [] } });
    if (p === '/api/me') return r.fulfill({ json: { person: null, google: true, test: false } });
    if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (p.startsWith('/play/')) return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': 'sandbox allow-scripts' } });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => { if (!/serviceWorker/.test(e.message)) bad.push('broke: ' + e.message); }); await p.goto(`${BASE}/?p=${id}`); await p.locator('.app[data-focus]').waitFor({ timeout: 20000 }); await p.waitForTimeout(1500); return p;
};
/** Pressed where it is seen: what lies over it would take the finger. */
const finger = async (p, q) => { const b = await p.locator(q).first().boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
const DOOR = '.about button[aria-label="Change it"]';
await Promise.all([['pg_0123456789ab', 390, 844], ['pg_0123456789ab', 375, 667], ['pg_feed00000000', 390, 844], ['pg_c105ed000000', 390, 844]].map(async ([id, width, height]) => { const as = `${WORKS[id][0]} ${width}x${height}`; try {
  const p = await open(id, { width, height }); await finger(p, '.focus-more'); await p.locator('.about').waitFor({ timeout: 5000 }); await p.waitForTimeout(600);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/behind-${WORKS[id][0].split(' ')[0]}-${width}.png` });
  const n = await p.locator(DOOR).count(); if (!WORKS[id][2]) { if (n) bad.push(`${as}: its maker lets nobody change it, and it is offered`); await p.context().close(); return; }
  if (!n) { bad.push(`${as}: behind the ⋯ there is no way to have it changed`); await p.context().close(); return; }
  const off = await p.evaluate((w) => [...document.querySelectorAll('.about-four button')].map((e) => e.getBoundingClientRect()).filter((r, i, a) => r.left < 0 || r.right > w || r.width < 44 || (a[i + 1] && r.right > a[i + 1].left)).length, width); if (off) bad.push(`${as}: ${off} of its buttons are cut, small or on another`);
  const marks = await p.evaluate(() => [...document.querySelectorAll('.about-four button svg')].map((e) => Math.round(e.getBoundingClientRect().width))); if (Math.max(...marks) > 24) bad.push(`${as}: a mark of another size than the rest, ${marks}`);
  await finger(p, DOOR); await p.locator('textarea[aria-label^="Say what to change"]').waitFor({ timeout: 5000 }).catch(() => bad.push(`${as}: pressed, there is no line to write in`)); if (await p.locator('.about').count()) bad.push(`${as}: pressed, the details are still over the work`);
  if (process.env.SHOTS) { await p.waitForTimeout(600); await p.screenshot({ path: `${process.env.SHOTS}/behind-${WORKS[id][0].split(' ')[0]}-${width}-line.png` }); }
  await p.context().close();
} catch (e) { bad.push(`${as}: ${e.message.split('\n')[0]}`); } }));
await browser.close();
if (bad.length) { console.error('behind the ⋯:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('behind ok: the way to have it changed is behind the ⋯, by a finger, and opens the line');
