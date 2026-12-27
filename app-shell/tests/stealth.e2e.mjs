// The home keeps its chrome (owner 12-19), in a real browser: the app's marks stay on a touch on the page (docs/INTERACTION_SPEC.md §1,
// State A) and stay after six seconds with no hand on the app; the page is never told a new box.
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
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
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

  await app.waitForTimeout(1500);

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
  // State A (docs/INTERACTION_SPEC.md §1): a touch on the page never hides the chrome, and no wait does either.
  await app.waitForTimeout(400);
  if ((await chrome()).rows !== awake.rows) fail('a first touch on the page moved the chrome');
  await shot('stealth-2-touched');
  await app.waitForTimeout(6000);
  const later = await chrome();
  if (later.rows !== awake.rows) fail(`six seconds with no hand changed the chrome: ${awake.rows} → ${later.rows} rows`);
  if (await app.evaluate(() => document.querySelector('.app').hasAttribute('data-calm'))) fail('the app stepped its marks back');
  const after = await told();
  if (after !== before) fail(`the page was told a new box: ${before} → ${after}`);
  await shot('stealth-3-six-seconds');
  console.log('stealth e2e ok', JSON.stringify({ stage, awake: awake.rows, later: later.rows, box: before }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
