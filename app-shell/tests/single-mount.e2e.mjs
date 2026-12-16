// One page loaded at rest, a drag put back when the finger is taken away, no selection on the stage (#570), in a real browser.
//   node tests/single-mount.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8800, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const WORDS = '<p>The tide goes out twice a day, and the ferry waits for it, a long line a finger can press and drag across.</p>'.repeat(12);
const PAGES = {
  heavy: ['Its own loop', '<body style="margin:0;background:#3a1d1d;height:100vh"><script>window.__frames=0;(function l(){window.__frames++;requestAnimationFrame(l)})();</script></body>'],
  words: ['A long read', `<body style="margin:0;padding:80px 24px;background:#f4efe6;color:#222;font:18px/1.5 Georgia">${WORDS}</body>`],
  plain: ['Plain', '<body style="margin:0;background:#26304a;height:100vh"></body>'],
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(PAGES).map(([id, [title]]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(heavy|words|plain)(\\?.*)?$'), (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + 'iframe[title="Its own loop"]').waitFor();
  await app.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] });
  const title = () => app.evaluate(() => document.querySelector('.face[data-on] .info .title')?.textContent);
  const loaded = () => app.evaluate(() => [...document.querySelectorAll('.face[data-on] .pages iframe')].map((f) => f.title));
  const pose = () => app.evaluate(() => getComputedStyle(document.querySelector('.face[data-on] .pages iframe[aria-hidden="false"]')).transform);
  const shot = (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
  const frameOf = async (t) => (await app.locator(ON + `iframe[title="${t}"]`).elementHandle()).contentFrame();

  // 1. At rest one page is loaded; a drag up loads the next under the finger; once the turn has settled, one again.
  if ((await loaded()).length !== 1) fail('at rest these are loaded: ' + (await loaded()));
  await shot('5-iframe-count-at-rest');
  const rest = await pose();
  await touch('touchStart', 200, 600);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', 200, 600 - 25 * i); await app.waitForTimeout(16); }
  await app.waitForTimeout(200);
  const held = await loaded();
  await shot('6-mount-during-turn');
  if (held.length !== 2 || !held.includes('A long read')) fail('mid-drag these are loaded: ' + held);
  await touch('touchEnd');
  await app.waitForFunction(() => document.querySelectorAll('.face[data-on] .pages iframe').length === 1, null, { timeout: 2000 }).catch(async () => fail('after the turn these stay loaded: ' + (await loaded())));
  if ((await title()) !== 'A long read') fail('the drag up did not turn the page: ' + (await title()));

  // 2. A finger taken away mid-drag (touchcancel) is put back, never turned, within 450 ms.
  await touch('touchStart', 200, 300);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', 200, 300 + 30 * i); await app.waitForTimeout(16); }
  await touch('touchCancel');
  await app.waitForTimeout(450);
  if ((await title()) !== 'A long read') fail('a cancelled drag turned the page: ' + (await title()));
  if ((await pose()) !== rest) fail('450 ms after the cancel the page still stands at ' + (await pose()));
  await shot('2-after-cancel');

  // 3. A release lost on the way (the bridge says a drag, then nothing): the app puts it back by itself.
  const words = await frameOf('A long read');
  await words.evaluate(() => parent.postMessage({ tiffin: 'drag', dy: -260 }, '*'));
  await app.waitForTimeout(120);
  const away = await pose();
  await app.waitForTimeout(450 + 400);
  if (away === rest) fail('the lost drag never moved the page (the test is wrong)');
  if ((await pose()) !== rest || (await title()) !== 'A long read') fail(`a drag with no release stays at ${await pose()} on ${await title()}`);

  // 4. The words on the stage are not selected by a press and drag; nor in focus, and out again the stage mark is back.
  await app.waitForTimeout(400);
  const box = await app.locator(ON + 'iframe[title="A long read"]').boundingBox();
  const drag = async () => { await app.mouse.move(box.x + 40, box.y + 160); await app.mouse.down(); await app.mouse.move(box.x + 300, box.y + 300, { steps: 8 }); await app.mouse.up(); return words.evaluate(() => getSelection().toString()); };
  const picked = await drag();
  await shot('3-selection-gesture');
  if (picked) fail('the stage selected: ' + picked.slice(0, 30));
  if (!(await words.evaluate(() => document.documentElement.hasAttribute('data-tf-stage')))) fail('the page is not marked as on the stage');
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'));
  await app.waitForTimeout(400);
  const inFocus = await drag();
  await shot('4-focus-selection');
  if (inFocus) fail('in focus the words were selected: ' + inFocus.slice(0, 30));
  await app.locator('.focus-exit').click();
  await app.waitForTimeout(400);
  if (await words.evaluate(() => getSelection().toString())) fail('out of focus the selection stays');
  if (!(await words.evaluate(() => document.documentElement.hasAttribute('data-tf-stage')))) fail('out of focus the page is not on the stage again');

  // 5. A key turns too: the page it goes to is loaded first, and after the turn one page is.
  await app.evaluate(() => { document.activeElement?.blur?.(); dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })); });
  await app.waitForFunction(() => document.querySelector('.face[data-on] .info .title')?.textContent === 'Plain', null, { timeout: 2000 }).catch(async () => fail('the key did not turn: ' + (await title())));
  await app.waitForFunction(() => document.querySelectorAll('.face[data-on] .pages iframe').length === 1, null, { timeout: 2000 }).catch(async () => fail('after the key these stay loaded: ' + (await loaded())));
  console.log('single-mount e2e ok', JSON.stringify({ held, picked, inFocus: inFocus.slice(0, 20) }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
