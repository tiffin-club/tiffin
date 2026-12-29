// The phone's tilt in a real browser: build the app, run the worker (wrangler dev), drive it with Playwright and real touch.
//   node tests/sensors.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// A frame with no origin hears no sensors, so the app hands them to the page played in Focus (web/src/sensors.ts). A browser with
// no phone under it has no readings: they are events dispatched on the app's own window, and the iPhone's question is a stand-in
// that wants a tap, and sends nothing before its yes, as the real one does. Whether WebKit takes the tap in the frame as the app's is not seen here.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8811, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const FIXTURES = { pg_tilt: 'Tilt the marble', pg_ask: 'Ask, then tilt' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors " + BASE;
const GRID = '.face[data-face="lounge"][data-on] .work[data-plays] .card-live[data-drawn]', LIVE = ':is(.reel .leaf[data-rel="0"] .card-live:not(.card-hole), .card-live[data-lent="0"])', TAKEN = '.card-live[data-focus]', OWN = '.player-stage iframe[aria-hidden="false"]';
const browser = await chromium.launch();

/** A phone with the app open. `answer`: the browser asks the person first, as an iPhone does, and this is what they say. */
async function phone(answer) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  if (answer) await ctx.addInitScript((said) => {
    window.__asked = 0;
    for (const C of [DeviceOrientationEvent, DeviceMotionEvent]) C.requestPermission = async () => {
      if (window !== top) return 'denied';
      if (!navigator.userActivation.isActive) throw new DOMException('no tap', 'NotAllowedError');
      window.__asked++; window.__sends = said === 'granted'; return said;
    };
  }, answer);
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(FIXTURES).map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#14261F', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/pg_(tilt|ask)(\\?.*)?$'), (r) => {
    const ask = r.request().url().includes('/pg_ask'), html = readFileSync(new URL('./fixtures/pages/tilt.html', import.meta.url), 'utf8');
    return r.fulfill({ body: html.replace('<html lang="en">', ask ? '<html lang="en" data-ask>' : '<html lang="en">').replace('<head>', () => `<head><script>${BRIDGE}</script>`), headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage(), cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const hold = async (x, y, ms) => { await touch('touchStart', x, y); await app.waitForTimeout(ms); await touch('touchEnd'); };
  const frame = async (q) => { await app.locator(q).first().waitFor({ timeout: 10000 }); return (await app.locator(q).first().elementHandle()).contentFrame(); };
  return {
    ctx, app, tap: (x, y) => hold(x, y, 60),
    /** From the Lounge's reel, by the slow press: Focus takes the work's own frame. */
    async card() {
      await app.goto(BASE + '/'); await app.locator(GRID).waitFor({ timeout: 10000 }); await app.locator('.lead-play').click(); await app.waitForTimeout(600); await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 10000 });
      const f = await frame(LIVE); await tilt(app); await app.waitForTimeout(100);
      if ((await got(f)).length) fail('a page in its card was sent the tilt');
      await hold(195, 422, 1000); await app.locator(TAKEN).waitFor({ timeout: 3000 }).catch(() => fail('Focus did not take the card\'s frame'));
      await app.waitForTimeout(700); return f;
    },
    /** By its link: Focus's own frame. */
    async link(id) { await app.goto(`${BASE}/?p=${id}`); const f = await frame(OWN); await f.locator('#marble').waitFor(); await app.waitForTimeout(1200); return f; },
  };
}
const tilt = (app, n = 1, gamma = 12) => app.evaluate(async ([n, gamma]) => { for (let i = 0; i < n; i++) { if (window.__asked === undefined || window.__sends) dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 30, gamma, absolute: false })); await new Promise((r) => setTimeout(r, 20)); } }, [n, gamma]);
/** The readings the page had; a browser with no sensor sends one empty one of its own, which is none. */
const got = (f) => f.evaluate(() => window.__got.filter((g) => g[1] !== null)), said = (f) => f.evaluate(() => window.__said), asked = (app) => app.evaluate(() => window.__asked);
const shot = async (app, name) => { if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

try {
  await up();
  for (const way of ['card', 'link']) {
    // 1. A browser that does not ask: a game that only listens is steered, by either way into Focus.
    const p = await phone(), f = await p[way]('pg_tilt');
    await shot(p.app, `${way}-1-still`);
    // Pressed before the first reading: the browser's own requestPermission, which here leaves the question open, takes nothing from it.
    await p.tap(195, 500); await p.app.waitForTimeout(300);
    await tilt(p.app, 5); await p.app.waitForTimeout(100);
    const g = await got(f);
    if (g.length !== 5 || String(g[0]) !== 'deviceorientation,30,12,true') fail(`${way}: five tilts reached the page in Focus as ${JSON.stringify(g)}`);
    await shot(p.app, `${way}-2-tilted`);
    // 2. Under the pause menu it hears none, and goes on after.
    await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 });
    await tilt(p.app, 5); if ((await got(f)).length !== 5) fail(`${way}: the page was tilted under the pause menu`);
    await p.app.keyboard.press('Enter'); await p.app.locator('.pause').waitFor({ state: 'detached', timeout: 3000 }); await p.app.waitForTimeout(400);
    await tilt(p.app, 3); await p.app.waitForTimeout(100); if ((await got(f)).length !== 8) fail(`${way}: the tilt did not come back after the pause (${(await got(f)).length})`);
    // 3. A sensor faster than 60 a second is thinned.
    const n = (await got(f)).length;
    await p.app.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 1000) { dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 1, gamma: 1 })); await new Promise((r) => setTimeout(r, 1)); } });
    const rate = (await got(f)).length - n; if (rate > 62 || rate < 40) fail(`${way}: ${rate} readings in a second`);
    // 4. Out of Focus the card hears none again.
    if (way === 'card') {
      await p.app.keyboard.press('Escape'); await p.app.locator('.pause').waitFor({ timeout: 2000 }); await p.app.keyboard.press('ArrowUp'); await p.app.keyboard.press('Enter');
      await p.app.locator(TAKEN).waitFor({ state: 'detached', timeout: 3000 }); const was = (await got(f)).length;
      await tilt(p.app, 3); if ((await got(f)).length !== was) fail('the card was still tilted out of Focus');
    }
    await p.ctx.close();
  }
  // 5. A browser that asks, and a game that never does: the press that led in asks nothing, the first tap in it does, once.
  {
    const p = await phone('granted'), f = await p.card();
    await tilt(p.app, 2); if (await asked(p.app) || (await got(f)).length) fail('the person was asked, or the page tilted, before a tap in it');
    await p.tap(195, 500); await p.app.waitForTimeout(200); await tilt(p.app, 3); await p.app.waitForTimeout(100);
    await p.tap(195, 500); await p.app.waitForTimeout(200);
    if (await asked(p.app) !== 1 || (await got(f)).length !== 3) fail(`a tap asked ${await asked(p.app)} times, and ${(await got(f)).length} of 3 tilts came`);
    await p.ctx.close();
  }
  // 6. A game that asks from its own button hears the person's answer; a no is kept and not asked again.
  for (const answer of ['granted', 'denied']) {
    const p = await phone(answer), f = await p.link('pg_ask');
    for (let i = 0; i < 2; i++) {
      const b = await f.locator('#start').boundingBox(); if (!b) break;
      await p.tap(b.x + b.width / 2, b.y + b.height / 2); await p.app.waitForTimeout(300);
    }
    await tilt(p.app, 3); await p.app.waitForTimeout(100);
    if (await said(f) !== answer || await asked(p.app) !== 1 || (await got(f)).length !== (answer === 'granted' ? 3 : 0)) fail(`${answer}: the page heard ${await said(f)}, asked ${await asked(p.app)} times, ${(await got(f)).length} tilts`);
    await p.ctx.close();
  }
  console.log('sensors e2e ok');
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
