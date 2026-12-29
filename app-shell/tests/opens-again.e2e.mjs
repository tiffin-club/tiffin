// The app opened as a release comes up: for a moment the page and the files it names are of two releases, and one is answered 404. The
// app waits on its mark and opens by itself, once, at the address it was opened at (web/public/look.js).
//   vite build && node tests/opens-again.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://again.test', AT = '/?p=pg_0123456789ab&k=g1.key';
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const HTML = readFileSync(DIST + '/index.html', 'utf8'), MAIN = /\/assets\/main-[\w-]+\.js/.exec(HTML)[0], CSS = /\/assets\/main-[\w-]+\.css/.exec(HTML)[0];
const browser = await chromium.launch();
/** The built app over a stand-in tiffin. `answers(path, s)` says, `s` seconds after it was opened, what is given for a path: null as it is, or a body, or 404. */
async function opened(answers) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block', colorScheme: 'dark' }), t = Date.now(); let docs = 0;
  await ctx.route(BASE + '/**', async (r) => {
    const p = new URL(r.request().url()).pathname, own = answers(p, (Date.now() - t) / 1000); if (r.request().isNavigationRequest() && r.request().frame().parentFrame() === null) docs++;
    if (own === 'cut') return r.abort('connectionreset');
    if (own === 404) return r.fulfill({ status: 404, body: '' });
    if (own) return r.fulfill({ contentType: 'text/html', body: own });
    if (p === '/api/me') return r.fulfill({ json: { person: null, google: true, test: false } });
    if (p.startsWith('/api/pages/')) return r.fulfill({ json: { id: 'pg_0123456789ab', title: 'Street to Space', tiffin: 'Street', color: '#234', likes: 0 } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Street to Space</title><body style="background:#246">' });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const app = await ctx.newPage(); await app.goto(BASE + AT);
  const up = (ms) => app.waitForFunction(() => document.querySelector('#root').childElementCount > 0, null, { timeout: ms }).then(() => true, () => false);
  return { ctx, app, up, docs: () => docs, at: () => app.evaluate(() => location.pathname + location.search), kept: () => app.evaluate(() => sessionStorage.getItem('tiffin.again')), shot: (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/again-${n}.png` }) };
}
try {
  await Promise.all([
    (async () => { const v = await opened((p, s) => (p === MAIN && s < 4 ? 404 : null)); await v.app.waitForTimeout(1500); await v.shot('waits'); check(await v.up(15000) && v.docs() === 2 && await v.at() === AT, 'the page is new and its files are not yet: it opens by itself, once, where it was opened'); await v.app.waitForTimeout(1500); await v.shot('opens'); check(await v.kept() === null, 'opened, nothing of it is kept'); await v.ctx.close(); })(),
    (async () => { const old = HTML.replaceAll(MAIN, '/assets/main-gone0000.js'), v = await opened((p, s) => (p === '/' && s < 4 ? old : null)); check(await v.up(15000) && v.docs() === 2 && await v.at() === AT, 'the page is of before and its files are gone: the same'); await v.ctx.close(); })(),
    (async () => { const v = await opened((p, s) => (p === CSS && s < 3 ? 404 : null)); await v.app.waitForTimeout(7000); check(v.docs() === 2 && await v.app.evaluate(() => [...document.styleSheets].some((x) => /main-/.test(x.href ?? ''))), 'its style alone did not come: the same'); await v.ctx.close(); })(),
    (async () => { const v = await opened((p, s) => (p === MAIN && s < .1 ? 404 : s > 1 && s < 6 ? 'cut' : p === MAIN && s < 1 ? 404 : null)); await v.app.waitForTimeout(4000); check(v.docs() === 1, 'with no network it is not loaded again, which would leave nothing on the screen'); check(await v.up(15000), 'and opens when there is one'); await v.ctx.close(); })(),
    (async () => { const v = await opened((p) => (p === CSS ? 404 : null)); await v.app.waitForTimeout(16000); check(v.docs() === 1 || v.docs() <= 4, `a file that never comes: not loaded over and over (${v.docs()})`); const n = v.docs(); await v.app.waitForTimeout(6000); check(v.docs() === n, 'and it stops'); await v.ctx.close(); })(),
    (async () => { const v = await opened(() => null); check(await v.up(15000), 'any other day'); await v.app.waitForTimeout(3000); check(v.docs() === 1, 'it is loaded once'); await v.ctx.close(); })(),
  ]);
  console.log('opens-again: ok');
} finally { await browser.close(); }
