// What a page asks tiffin on its way to the stage is answered, never waited out; the app's hold stops its own loop (#570 ③).
//   node tests/offstage-ask.e2e.mjs
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8801, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
// The app's marks step back after 2.5 s (App.tsx CALM_AFTER): a touch on the app brings them back before a hidden button is pressed.
const wake = async (app) => { await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await app.waitForTimeout(220); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
// The asker saves (tiffin.action) every 400 ms from the moment it loads, and runs its own loop; it keeps how each ask ended.
const ASKER = '<body style="margin:0;background:#3a1d1d;height:100vh"><script>window.R={frames:0,asked:0,answered:0,codes:{},slowest:0};(function l(){R.frames++;requestAnimationFrame(l)})();setInterval(function(){var t=performance.now();R.asked++;tiffin.action({n:1}).then(function(){R.answered++},function(e){R.answered++;R.codes[e.code]=(R.codes[e.code]||0)+1}).finally(function(){R.slowest=Math.max(R.slowest,performance.now()-t)})},400);</script></body>';
const PAGES = { plain: ['Plain', '<body style="margin:0;background:#26304a;height:100vh"></body>'], asker: ['The asker', ASKER] };
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(PAGES).map(([id, [title]]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(plain|asker)(\\?.*)?$'), (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + 'iframe[title="Plain"]').waitFor();
  await app.waitForTimeout(1200);
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });

  // 1. A drag up held for a second and a half: the asker is loaded under the finger and asks on its way; let go, it lands.
  await touch('touchStart', 200, 600);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', 200, 600 - 30 * i); await app.waitForTimeout(16); }
  await app.waitForTimeout(1500);
  const asker = await (await app.locator(ON + 'iframe[title="The asker"]').elementHandle()).contentFrame();
  const onWay = await asker.evaluate(() => ({ asked: R.asked, answered: R.answered, stage: window.tiffinOnStage }));
  await touch('touchEnd');
  await app.waitForFunction(() => document.querySelector('.face[data-on] .info .title')?.textContent === 'The asker', null, { timeout: 3000 });
  await app.waitForTimeout(800);
  const landed = await asker.evaluate(() => ({ ...R, stage: window.tiffinOnStage }));
  if (!onWay.asked) fail('the asker asked nothing on its way');
  if (onWay.stage !== false || landed.stage !== true) fail(`the page did not hear where it is: on its way ${onWay.stage}, landed ${landed.stage}`);
  if (landed.answered < landed.asked - 1) fail(`asked ${landed.asked}, answered ${landed.answered} once it landed`);
  // 2. Nothing is ever waited out: 9 s on, every ask has an answer and none timed out.
  await app.waitForTimeout(9000);
  const later = await asker.evaluate(() => ({ ...R }));
  if (later.codes.TIMEOUT) fail(`${later.codes.TIMEOUT} asks were waited out`);
  if (later.answered < later.asked - 1) fail(`asked ${later.asked}, answered ${later.answered}`);
  if (later.slowest > 3100) fail(`an ask waited ${Math.round(later.slowest)} ms`);

  // 3. Covered by a sheet the page is held: its own loop stands; uncovered it runs again.
  await wake(app);
  await app.locator(ON + '.rail [aria-label="More"]').click();
  await app.waitForTimeout(500);
  const f0 = await asker.evaluate(() => R.frames);
  await app.waitForTimeout(1000);
  const f1 = await asker.evaluate(() => R.frames);
  const calm = await asker.evaluate(() => document.documentElement.hasAttribute('data-tf-calm'));
  await app.keyboard.press('Escape');
  await app.waitForTimeout(500);
  const f2 = await asker.evaluate(() => R.frames);
  await app.waitForTimeout(1000);
  const f3 = await asker.evaluate(() => R.frames);
  if (f1 - f0 > 1) fail(`held under the sheet the page drew ${f1 - f0} frames in a second`);
  if (!calm) fail('held, the page\'s animations were not stood still');
  if (f3 - f2 < 20) fail(`let go, the page drew ${f3 - f2} frames in a second`);
  console.log('offstage-ask e2e ok', JSON.stringify({ onWay, asked: later.asked, answered: later.answered, codes: later.codes, slowest: Math.round(later.slowest), held: f1 - f0, going: f3 - f2 }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
