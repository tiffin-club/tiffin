// The app plays a page in a real browser: build the app, run the worker (wrangler dev) and drive it with Playwright.
//   npm run e2e            (SHOTS=<dir> to keep screenshots)
// Checks what the unit tests cannot: the bridge runs inside the sandbox, reports time, holds and turns the page,
// and a link the page shows leaves only through the app.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
// Playwright as the machine has it (a project may also add it as a dependency).
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8799, BASE = `http://localhost:${PORT}`;
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
// The bridge is checked on fixed pages (tests/fixtures/pages), handed to the app in place of its feed: the app's own
// first page is the live weather, which a test cannot hold still.
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const FIXTURES = { first: 'Low tide, first light', ridge: 'Ridge line, last light', pour: 'The pour-over, slowly' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src blob: data:; frame-ancestors " + BASE;
const fixtures = async (ctx) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(FIXTURES).map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#36414F', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(first|ridge|pour)$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    const html = readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8').replace('<head>', `<head><script>${BRIDGE}</script>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await fixtures(ctx);
  const app = await ctx.newPage();
  const seen = [];
  await app.exposeFunction('__seen', (m) => seen.push(m));
  await app.addInitScript(() => addEventListener('message', (e) => { if (e.data && e.data.tiffin) window.__seen(e.data); }));
  await app.goto(BASE + '/');
  const frame = app.frameLocator('iframe[title="Low tide, first light"]');
  await frame.locator('h1').waitFor();

  // 1. It plays: the bridge reports time, and the app draws it as a line.
  await app.waitForFunction(() => /scaleX\(0\.[1-9]/.test(document.querySelector('.line').style.transform), null, { timeout: 8000 });
  if (!seen.some((m) => m.tiffin === 'time' && m.d === 8)) fail('no time from the bridge');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/1-front.png` });

  // 2. A page in the sandbox has no origin and cannot reach the web or move the app.
  const inside = app.frames().find((f) => f.url().endsWith('/play/first'));
  const probe = await inside.evaluate(async () => {
    const out = { origin: String(self.origin) };
    try { await fetch('https://example.com/'); out.fetch = 'reached'; } catch { out.fetch = 'blocked'; }
    try { top.location.href = 'https://example.com/'; out.top = 'tried'; } catch { out.top = 'blocked'; }
    return out;
  });
  await app.waitForTimeout(300);
  if (probe.origin !== 'null') fail('page has an origin: ' + probe.origin);
  if (probe.fetch !== 'blocked') fail('page reached the web');
  if (!app.url().startsWith(BASE)) fail('page moved the app to ' + app.url());

  // 3. It turns to its back at the end, and its link leaves only through the app.
  await frame.locator('.face.back a').waitFor({ state: 'visible', timeout: 12000 });
  await app.waitForTimeout(700); // the turn's fade
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/2-back.png` });
  const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }), frame.locator('.face.back a').click()]);
  if (!seen.some((m) => m.tiffin === 'open' && m.url === 'https://tidesandcurrents.noaa.gov/')) fail('the link did not go through the app');
  if (!(await inside.evaluate(() => location.pathname)).endsWith('/play/first')) fail('the page frame navigated');
  console.log('popup:', popup.url() || '(opening)');

  // 4. A sideways drag on the page turns it, and the next page starts from its front.
  const box = await app.locator('iframe[title="Low tide, first light"]').boundingBox();
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: box.height / 2 }] });
  await touch('touchStart', 320); for (const x of [300, 260, 200, 140, 90]) { await touch('touchMove', x); await app.waitForTimeout(16); } await touch('touchEnd');
  await app.waitForFunction(() => document.querySelector('.info .title')?.textContent === 'Ridge line, last light', null, { timeout: 4000 });
  await app.waitForTimeout(500);
  const ridge = app.frames().find((f) => f.url().endsWith('/play/ridge'));
  if (await ridge.evaluate(() => document.body.classList.contains('turned'))) fail('the next page came on stage already turned');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/3-turned.png` });

  // 5. Opened by itself, a page is sent to the app.
  const alone = await ctx.newPage();
  await alone.goto(BASE + '/play/weather');
  if (new URL(alone.url()).pathname !== '/') fail('page played on its own at ' + alone.url());
  console.log('e2e ok', JSON.stringify(probe));
} finally {
  await browser.close();
  // npx starts wrangler, which starts workerd: end the whole group, or the run never exits.
  process.kill(-dev.pid, 'SIGTERM');
}
