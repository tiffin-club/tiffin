// What of the phone a page may have, in a real browser: build the app, run the worker (wrangler dev), drive it with Playwright and real touch.
//   node tests/devices.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// A frame with no origin is given none of it, so the app holds it for the page played in Focus (web/src/devices.ts). The screen
// lock is Chromium's own, counted on the app's window. How a real iPhone behaves is not seen here.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8812, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors " + BASE;
const GRID = '.face[data-face="lounge"][data-on] .work[data-plays] .card-live[data-drawn]', LIVE = '.reel .leaf[data-rel="0"] .card-live', TAKEN = '.card-live[data-focus]', OWN = '.player-stage iframe[aria-hidden="false"]';
const browser = await chromium.launch();

async function phone() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, permissions: ['screen-wake-lock'] });
  // Every lock the app's own window takes, as the browser gives it.
  await ctx.addInitScript(() => {
    if (window !== top) return;
    const ask = navigator.wakeLock.request.bind(navigator.wakeLock); window.__locks = [];
    navigator.wakeLock.request = async (t) => { const l = await ask(t); window.__locks.push(l); return l; };
  });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: [['pg_dev', 'What the phone has'], ['pg_none', 'Asks for nothing']].map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#14261F', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/pg_(dev|none)(\\?.*)?$'), (r) => r.fulfill({
    body: readFileSync(new URL('./fixtures/pages/devices.html', import.meta.url), 'utf8').replace('<head>', () => `<head><script>${BRIDGE}</script>`),
    headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX },
  }));
  const app = await ctx.newPage(), cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const hold = async (x, y, ms) => { await touch('touchStart', x, y); await app.waitForTimeout(ms); await touch('touchEnd'); };
  const frame = async (q) => { await app.locator(q).first().waitFor({ timeout: 10000 }); return (await app.locator(q).first().elementHandle()).contentFrame(); };
  return {
    ctx, app, tap: (x, y) => hold(x, y, 60),
    /** From the Lounge's reel, by the slow press: Focus takes the work's own frame. */
    async card() {
      await app.goto(BASE + '/'); await app.locator(GRID).waitFor({ timeout: 10000 }); await hold(195, 422, 60); await app.waitForTimeout(600); await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 10000 });
      const f = await frame(LIVE); if (await on(app)) fail('a page in its card kept the screen on');
      await hold(195, 422, 1000); await app.locator(TAKEN).waitFor({ timeout: 3000 }).catch(() => fail('Focus did not take the card\'s frame'));
      await app.waitForTimeout(700); return f;
    },
    /** By its link: Focus's own frame. */
    async link(id) { await app.goto(`${BASE}/?p=${id}`); const f = await frame(OWN); await f.locator('#lamp').waitFor(); await app.waitForTimeout(1200); return f; },
  };
}
/** How many screen locks the app holds now, by the browser's own word. */
const on = (app) => app.evaluate(() => window.__locks.filter((l) => !l.released).length);
const shot = async (app, name) => { if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

try {
  await up();
  for (const way of ['card', 'link']) {
    const p = await phone(), f = await p[way]('pg_dev'), is = async (n, when) => { const got = await on(p.app); if (got !== n) fail(`${way}: ${got} screen locks ${when}, not ${n}`); };
    // 1. The page is told what is there; the lock it asked for before Focus is real in it.
    const has = await f.evaluate(() => window.__has);
    if (!has.wakeLock || !has.sensors || has.bluetooth) fail(`${way}: the page was told ${JSON.stringify(has)}`);
    await is(1, 'in Focus'); await shot(p.app, `${way}-1-kept-on`);
    // 2. Under the pause menu there is none, and it comes back by itself.
    await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await is(0, 'under the pause menu');
    await p.app.keyboard.press('Enter'); await p.app.locator('.pause').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(400); await is(1, 'after the pause');
    if (await f.evaluate(() => window.__lock.released)) fail(`${way}: the page's own lock did not outlive a pause`);
    // 3. The phone lets it go: the page hears so, and may ask again.
    await p.app.evaluate(() => window.__locks.at(-1).release()); await p.app.waitForTimeout(100);
    if (!(await f.evaluate(() => window.__lock.released))) fail(`${way}: the page was not told its lock was let go`);
    await f.evaluate(() => navigator.wakeLock.request('screen')); await p.app.waitForTimeout(200); await is(1, 'asked for again');
    // 4. Restart is a new document: one lock, its own.
    if (way === 'link') {
      await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await p.app.locator('.pause button', { hasText: 'Restart' }).click();
      await p.app.waitForTimeout(1800); await is(1, 'after a restart');
    }
    // 5. Left, none.
    await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await p.app.locator('.pause button', { hasText: 'Leave' }).click();
    await p.app.locator('.pause').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(600); await is(0, 'after leaving');
    await p.ctx.close();
  }
  console.log('devices e2e ok');
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
