// A page opened in full by its own maker (src/page/views.ts opened) is told as theirs, apart from a view: from the app in a
// browser and from one on a Home Screen, again when that app is brought back; somebody else's page, or one that only stands on the shelf, is not.
//   vite build && node tests/own-opens.e2e.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://own.test', OWN = 'pg_0123456789ab', OTHER = 'pg_feed00000000';
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const page = (id, mine) => ({ id, title: mine ? 'Win Jar' : 'Another work', tiffin: 'Jar', color: '#842', likes: 0, version: 1, ...(mine ? { mine: true, lounge: true } : {}) });
const browser = await chromium.launch();
async function app(at, home) {
  const told = [], ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  if (home) await ctx.addInitScript(() => { const was = matchMedia; window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : was(q)); });
  await ctx.route(BASE + '/**', async (r) => {
    const u = new URL(r.request().url()), p = u.pathname;
    if (p.endsWith('/view')) { told.push(p.split('/')[3] + u.search); return r.fulfill({ json: { ok: true } }); }
    if (p === '/api/pages/' + OWN) return r.fulfill({ json: { own: page(OWN, true) } });
    if (p === '/api/pages/' + OTHER) return r.fulfill({ json: { look: page(OTHER, false) } });
    if (p === '/api/feed') return r.fulfill({ json: { pages: u.searchParams.get('tab') === 'mine' ? [page(OWN, true)] : [page(OTHER, false)] } });
    if (p === '/api/me') return r.fulfill({ json: { person: { name: 'Mina', googleName: 'Mina', email: 'mina@example.com', picture: '', topics: [] }, joining: null, age: 'ok', google: true, test: false } });
    if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title><body style="margin:0;height:100vh;background:#842">' });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const on = await ctx.newPage(); await on.goto(BASE + at); await on.waitForTimeout(5000);
  return { on, own: () => told.filter((t) => t.includes('?own=')), done: () => ctx.close() };
}
try {
  const [safari, icon, others, shelf] = await Promise.all([app(`/?p=${OWN}`, false), app(`/?p=${OWN}`, true), app(`/?p=${OTHER}`, false), app('/', false)]);
  check(safari.own().join() === `${OWN}?own=app`, 'their own page, opened in a browser, is told once as theirs');
  check(icon.own().join() === `${OWN}?own=home`, 'and from a Home Screen as from there');
  check(others.own().length === 0 && shelf.own().length === 0, 'somebody else\'s page is not theirs, nor is one that stands on the shelf opened');
  const turn = (h) => icon.on.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await turn(true); await icon.on.waitForTimeout(2500); const away = icon.own().length;
  await turn(false); await icon.on.waitForTimeout(2500);
  check(away === 1 && icon.own().length === 2, 'the app put away tells nothing, and brought back is opened again');
  await Promise.all([safari, icon, others, shelf].map((x) => x.done()));
  console.log('own-opens: ok');
} finally { await browser.close(); }
