// A work is put on a Home Screen from its Share (web/src/homescreen.ts): in a browser that offers it, one press; on an iPhone the
// work's own document opens, the one its browser's menu reads, and says where that menu is; not from an app already there.
//   vite build && node tests/homescreen.e2e.mjs        (SHOTS=<dir> to keep screenshots, of the sheet on every width)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist', import.meta.url).pathname, BASE = 'https://home.test', JAR = 'pg_0123456789ab';
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/json', woff2: 'font/woff2', png: 'image/png' };
const check = (ok, what) => { if (!ok) throw new Error(what); console.log('ok', what); };
const jar = { id: JAR, title: 'Win Jar', tr: 'tr_1', tiffin: 'Jar', color: '#842', likes: 0, version: 1, mine: true, lounge: true };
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
    if (p === '/api/mine/tiffins') return r.fulfill({ json: { tiffins: [{ ...jar, tr: 'tr_1', at: 1, subject: 'Jar', own: true, count: 1, latest: 1.7e12, faces: [jar], line: [jar], seen: 1, fresh: false, began: 1.7e12 }] } });
    if (p === '/api/marks') return r.fulfill({ json: { like: [], favorite: [], report: [] } });
    if (p === '/api/connectors') return r.fulfill({ json: { apps: [] } });
    if (p.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: 'NOT_FOUND' } });
    if (p.startsWith('/play/')) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title><body style="margin:0;height:100vh;background:#842">' });
    try { const f = p === '/' ? '/index.html' : p; return await r.fulfill({ contentType: TYPES[f.split('.').pop()] ?? 'application/octet-stream', body: readFileSync(DIST + f) }); } catch { return r.fulfill({ status: 404, body: '' }); }
  });
  const on = await ctx.newPage(); on.setDefaultTimeout(9000); await on.goto(BASE + at); await on.waitForTimeout(4000);
  const way = on.locator('.share-ways').getByRole('button', { name: 'Home Screen' }), says = on.getByRole('button', { name: /on the Home Screen: Menu, Share, Add to Home Screen/ });
  const share = async () => { if (!(await on.locator('.about').count())) await on.locator('.focus-more').click(); await on.locator('.about').getByRole('button', { name: 'Share' }).click(); await on.locator('.share-ways').first().waitFor(); await on.waitForTimeout(700); };
  return { on, way, says, share, loads: () => loads, at: () => on.evaluate(() => location.pathname + location.search), shot: (n) => (process.env.SHOTS ? on.screenshot({ path: `${process.env.SHOTS}/home-${n}.png` }) : null), done: () => ctx.close() };
}
try {
  const [link, lounge, inside, offered, icon] = await Promise.all([phone(`/?p=${JAR}`), phone('/'), phone('/'), phone(`/?p=${JAR}`, { iphone: false }), phone(`/?p=${JAR}`, { there: true })]);
  await link.share(); await link.shot('sheet'); await link.way.click(); await link.says.waitFor(); await link.on.waitForTimeout(500); await link.shot('says');
  check(link.loads() === 1, 'opened by its link, the document is the work\'s: it shows at once what to press in the browser');
  // The screen mock's numbers: an icon of 48, three shapes of 44 in the order a browser has them, no words, clear of the bar below, over the whole work.
  const stands = await link.on.evaluate(() => { const box = (q) => [...document.querySelectorAll(q)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }); return { icon: box('.pin-icon')[0], shapes: box('.pin-shapes i'), bar: box('.pin-bar')[0], words: document.querySelector('.pin-way').innerText.trim(), about: document.querySelectorAll('.about').length, other: ['.focus-more', '.focus-hand', '.focus-pause'].filter((q) => { const e = document.querySelector(q); return e && Number(getComputedStyle(e).opacity) > 0; }), h: innerHeight, w: innerWidth }; });
  check(stands.icon[2] === 48 && stands.icon[3] === 48 && stands.shapes.length === 3 && stands.shapes.every((b) => b[2] === 44 && b[3] === 44) && stands.words === '', `an icon and three shapes, and no words ${JSON.stringify(stands)}`);
  check(stands.about === 0 && stands.other.length === 0 && stands.h - stands.bar[1] - stands.bar[3] >= 8 && Math.abs(stands.bar[0] * 2 + stands.bar[2] - stands.w) <= 1, 'over the work alone, in the middle, clear of the bar');
  await link.on.goBack(); await link.says.waitFor({ state: 'detached' }); await link.on.waitForTimeout(500);
  check(link.loads() === 1 && (await link.at()).includes(JAR) && await link.on.locator('.focus-more').evaluate((e) => getComputedStyle(e).opacity) === '1', 'Back closes it alone: the work is there, with its buttons');
  await link.share(); await link.way.click(); await link.says.click({ position: { x: 100, y: 300 } }); await link.says.waitFor({ state: 'detached' });

  await lounge.on.getByRole('button', { name: 'Play Win Jar' }).first().click(); await lounge.on.waitForTimeout(2500); await lounge.shot('from-lounge');
  await lounge.share(); check(lounge.loads() === 1 && !(await lounge.at()).includes('p='), 'come to from the Lounge, the document is still tiffin\'s');
  await lounge.way.click(); await lounge.says.waitFor({ timeout: 15000 }); await lounge.shot('opened');
  check(lounge.loads() === 2 && await lounge.at() === `/?p=${JAR}`, 'one press opens the work\'s own, and it shows the same');
  await lounge.on.goBack(); await lounge.says.waitFor({ state: 'detached' }); await lounge.on.waitForTimeout(400); check(lounge.loads() === 2 && await lounge.at() === `/?p=${JAR}`, 'the first back closes that alone');
  await lounge.on.goBack(); await lounge.on.waitForTimeout(3000);
  check(!(await lounge.at()).includes('p=') && await lounge.on.locator('.share').count() === 0, 'and back is where they came from, the sheet closed');

  await inside.on.locator('.tabs').getByRole('button', { name: 'Mine' }).click(); await inside.on.waitForTimeout(1500);
  await inside.on.touchscreen.tap(120, 250); await inside.on.waitForTimeout(1500); await inside.on.locator('[aria-label="Share"]:visible').click(); await inside.way.waitFor();
  // The address may be the work's already, where the person came to it in the app: the document still is not.
  await inside.on.evaluate((at) => history.replaceState(history.state, '', at), `/?p=${JAR}`);
  await inside.way.click(); await inside.says.waitFor({ timeout: 15000 });
  check(inside.loads() === 2 && await inside.at() === `/?p=${JAR}`, 'from Mine too, and where the address was the work\'s already it is opened anew');
  await inside.on.reload(); await inside.on.waitForTimeout(3000); check(await inside.says.count() === 0, 'shown once: loaded again it is not there');

  await offered.share(); check(await offered.way.count() === 0, 'a browser that cannot has no such way');
  await offered.on.keyboard.press('Escape');
  await offered.on.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = (window.asked ?? 0) + 1; }; dispatchEvent(e); });
  await offered.share(); await offered.way.click(); await offered.on.waitForTimeout(300);
  check(await offered.on.evaluate(() => window.asked) === 1 && offered.loads() === 1, 'one that offers it itself is asked by the one press');

  await icon.share(); check(await icon.way.count() === 0, 'nor has an app that is on the Home Screen already');
  // Every way stands on the sheet or is seen to go on past its edge.
  await link.on.waitForTimeout(3000); await link.share();
  for (const [w, h] of [[375, 667], [390, 844], [402, 874], [440, 956], [951, 669], [669, 951]]) {
    await link.on.setViewportSize({ width: w, height: h }); await link.on.waitForTimeout(300); await link.shot(`sheet-${w}`);
    const cut = await link.on.evaluate(() => { const edge = document.querySelector('.share').getBoundingClientRect().right; return [...document.querySelectorAll('.share-ways span')].map((x) => x.getBoundingClientRect()).filter((r) => r.left > edge - 16).length; });
    check(cut === 0, `at ${w} no way is out of sight`);
  }
  await Promise.all([link, lounge, inside, offered, icon].map((x) => x.done()));
  console.log('homescreen: ok');
} finally { await browser.close(); }
