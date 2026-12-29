// A work is put on a Home Screen from its Share (web/src/homescreen.ts): in a browser that offers it, one press; on an iPhone the
// work's own document opens, the one its browser's menu reads, and says where that menu is; not from an app already there.
//   vite build && node tests/homescreen.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://home.test', JAR = 'pg_0123456789ab';
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const jar = { id: JAR, title: 'Win Jar', tiffin: 'Jar', color: '#842', likes: 0, version: 1, mine: true, lounge: true };
const browser = await chromium.launch();
async function phone(at, { iphone = true, there = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', ...(iphone ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1' } : {}) });
  let loads = 0;
  if (iphone) await ctx.addInitScript((on) => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => on }), there);
  // The ways a phone's sheet has: headless, the browser has no share of its own.
  await ctx.addInitScript(() => { Navigator.prototype.share = async () => {}; Navigator.prototype.canShare = () => true; });
  await ctx.route(BASE + '/**', async (r) => {
    const u = new URL(r.request().url()), p = u.pathname;
    if (p === '/' && r.request().isNavigationRequest()) loads++;
    if (p.endsWith('/view')) return r.fulfill({ json: { ok: true } });
    if (p === '/api/pages/' + JAR) return r.fulfill({ json: { own: jar } });
    if (p === '/api/feed') return r.fulfill({ json: { pages: [jar] } });
    if (p === '/api/me') return r.fulfill({ json: { person: { name: 'Mina', googleName: 'Mina', email: 'mina@example.com', picture: '', topics: [] }, joining: null, age: 'ok', google: true, test: false } });
    if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title><body style="margin:0;height:100vh;background:#842">' });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const on = await ctx.newPage(); on.setDefaultTimeout(9000); await on.goto(BASE + at); await on.waitForTimeout(4000);
  const way = on.locator('.share-ways').getByRole('button', { name: 'Home Screen' }), says = on.locator('.notice', { hasText: 'Add to Home Screen' });
  const share = async () => { if (!(await on.locator('.about').count())) await on.locator('.focus-more').click(); await on.locator('.about').getByRole('button', { name: 'Share' }).click(); await on.locator('.share-ways').waitFor(); await on.waitForTimeout(700); };
  return { on, way, says, share, loads: () => loads, at: () => on.evaluate(() => location.pathname + location.search), shot: (n) => (process.env.SHOTS ? on.screenshot({ path: `${process.env.SHOTS}/home-${n}.png` }) : null), done: () => ctx.close() };
}
try {
  const [link, lounge, inside, offered, icon] = await Promise.all([phone(`/?p=${JAR}`), phone('/'), phone('/'), phone(`/?p=${JAR}`, { iphone: false }), phone(`/?p=${JAR}`, { there: true })]);
  await link.share(); await link.shot('sheet'); await link.way.click(); await link.says.waitFor(); await link.on.waitForTimeout(500); await link.shot('says');
  check(link.loads() === 1, 'opened by its link, the document is the work\'s: it says at once where the browser puts it there');

  await lounge.on.getByRole('button', { name: 'Play Win Jar' }).first().click(); await lounge.on.waitForTimeout(2500); await lounge.shot('from-lounge');
  await lounge.share(); check(lounge.loads() === 1 && !(await lounge.at()).includes('p='), 'come to from the Lounge, the document is still tiffin\'s');
  await lounge.way.click(); await lounge.says.waitFor({ timeout: 15000 }); await lounge.shot('opened');
  check(lounge.loads() === 2 && await lounge.at() === `/?p=${JAR}`, 'one press opens the work\'s own, and it says the same');
  await lounge.on.goBack(); await lounge.on.waitForTimeout(3000);
  check(!(await lounge.at()).includes('p=') && await lounge.on.locator('.share').count() === 0, 'and back is where they came from, the sheet closed');

  const cdp = await inside.on.context().newCDPSession(inside.on), touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [{ x: 195, y: 250 }]); await inside.on.waitForTimeout(1000); await touch('touchEnd', []); await inside.on.waitForTimeout(2500);
  check(await inside.at() === `/?p=${JAR}` && inside.loads() === 1, 'entered in the app itself, the address is the work\'s and the document still is not');
  await inside.share(); await inside.way.click(); await inside.says.waitFor({ timeout: 15000 });
  check(inside.loads() === 2 && await inside.at() === `/?p=${JAR}`, 'the same address is opened anew');
  await inside.on.reload(); await inside.on.waitForTimeout(3000); check(await inside.says.count() === 0, 'said once: loaded again it says nothing');

  await offered.share(); check(await offered.way.count() === 0, 'a browser that cannot has no such way');
  await offered.on.keyboard.press('Escape');
  await offered.on.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = (window.asked ?? 0) + 1; }; dispatchEvent(e); });
  await offered.share(); await offered.way.click(); await offered.on.waitForTimeout(300);
  check(await offered.on.evaluate(() => window.asked) === 1 && offered.loads() === 1, 'one that offers it itself is asked by the one press');

  await icon.share(); check(await icon.way.count() === 0, 'nor has an app that is on the Home Screen already');
  await Promise.all([link, lounge, inside, offered, icon].map((x) => x.done()));
  console.log('homescreen: ok');
} finally { await browser.close(); }
