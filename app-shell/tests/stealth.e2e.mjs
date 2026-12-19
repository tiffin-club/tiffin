// The stage stepped back (spec 12-16 ④), in a real browser: the page runs under the whole screen, the app's marks stay on a
// touch on the page (docs/INTERACTION_SPEC.md §1, State A) and go after 2.5 s with no hand, at most 100 px of them stay, and a touch on the app brings them back within 200 ms.
//   node tests/stealth.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8802, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const PAGES = {
  one: ['First', '<body style="margin:0;background:#1d3a2a;height:100vh"></body>'],
  two: ['Second', '<body style="margin:0;background:#26304a;height:100vh"></body>'],
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(PAGES).map(([id, [title]]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(one|two)(\\?.*)?$'), (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + 'iframe[title="First"]').waitFor();
  const shot = (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
  const calm = () => app.evaluate(() => document.querySelector('.app').hasAttribute('data-calm'));
  // What of the app is still drawn over the page: how many rows of the screen hold some of it (the union of their heights).
  const chrome = () => app.evaluate(() => {
    const seen = (e) => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && +s.opacity > 0.05; };
    const spans = [];
    for (const e of document.querySelectorAll('.header > *, .face[data-on] :is(.rail > *, .info > *), .tiffins')) {
      let on = seen(e); for (let p = e.parentElement; on && p; p = p.parentElement) on = seen(p);
      const r = e.getBoundingClientRect(); if (on && r.width && r.height) spans.push([Math.round(r.top), Math.round(r.bottom), e.getAttribute('aria-label') || e.className]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let rows = 0, end = -1;
    for (const [t, b] of spans) { if (b > end) { rows += b - Math.max(t, end); end = b; } }
    return { rows, spans };
  });

  // The agent leans in once the app has opened (App.tsx LEAN_IN) and the marks come back for it: start after that, awake.
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-calm'), null, { timeout: 8000 });
  await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await app.waitForTimeout(220);

  // 1. The page is a card below the header to the foot of the screen (owner 12-19), the same as the marks fade.
  const stage = await app.evaluate(() => { const r = document.querySelector('.face[data-on] .pages iframe[aria-hidden="false"]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); });
  if (stage[0] !== 0 || stage[1] < 56 || stage[2] !== 390 || stage[1] + stage[3] !== 844) fail('the page is drawn at ' + stage);
  const awake = await chrome();
  await shot('stealth-1-awake');

  // 2. A touch on the page leaves the marks where they are; after 2.5 s with no hand on the app they step back, and at most 100 px of them stay.
  const frame = await (await app.locator(ON + 'iframe[title="First"]').elementHandle()).contentFrame();
  const told = () => frame.evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k)).join(' '));
  await app.waitForTimeout(500);
  const before = await told();
  const cdp = await ctx.newCDPSession(app);
  // A touch that moves off its point (a tap would lead into focus, owner 12-19).
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 420 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 440 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // State A (docs/INTERACTION_SPEC.md §1): a touch on the page never hides the chrome; only the quiet wait steps it back.
  await app.waitForTimeout(400);
  if (await calm()) fail('a first touch on the page stepped the marks back');
  if ((await chrome()).rows !== awake.rows) fail('a first touch on the page moved the chrome');
  await shot('stealth-2-touched-awake');
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-calm'), null, { timeout: 3000 }).catch(() => fail('2.5 s with no hand did not step the marks back'));
  await app.waitForTimeout(400);
  const back = await chrome();
  // The page does not move as the marks go: the box it is told stays the same.
  const after = await told();
  if (after !== before) fail(`the page was told a new box as the marks stepped back: ${before} → ${after}`);
  await shot('stealth-2-calm');
  if (back.rows > 100) fail(`stepped back, ${back.rows} px of the app stay drawn: ` + JSON.stringify(back.spans));
  if (!(await frame.evaluate(() => !!document.body))) fail('the page went away');

  // 3. A touch where the header stood (its talk button, top right) brings them back within 200 ms, and does not press it.
  const t0 = Date.now();
  await app.mouse.click(355, 34);
  await app.waitForFunction(() => +getComputedStyle(document.querySelector('.face[data-on] .header') ?? document.querySelector('.header')).opacity > 0.95, null, { timeout: 1000, polling: 'raf' }).catch(() => fail('a touch on the app did not bring the marks back'));
  const woke = Date.now() - t0;
  if (woke > 200 + 60) fail(`the marks came back in ${woke} ms`);
  if (await calm()) fail('still stepped back after the touch');
  if (await app.evaluate(() => document.querySelector('.curtain')?.getAttribute('data-state') === 'open')) fail('the touch that woke the app also opened the talk');

  // 4. With no hand on the app they step back again after 2.5 s, and not before.
  await app.waitForTimeout(2000);
  if (await calm()) fail('stepped back before 2.5 s');
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-calm'), null, { timeout: 1500 }).catch(() => fail('2.5 s with no hand did not step the marks back'));

  // 5. Stepped back, the foot still turns the page.
  await app.locator(ON + '.info [aria-label="Next page"]').click();
  await app.waitForFunction(() => document.querySelector('.face[data-on] .info .title')?.textContent === 'Second', null, { timeout: 2000 }).catch(() => fail('the foot did not turn the page'));
  console.log('stealth e2e ok', JSON.stringify({ stage, awake: awake.rows, back, woke, box: before }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
