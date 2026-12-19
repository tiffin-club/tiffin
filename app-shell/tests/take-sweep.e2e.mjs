// A subject's takes in a real browser (docs/INTERACTION_SPEC.md §1, takes first): on the Lounge a sweep sideways steps the
// take, past the last it goes along the line as before; ← → and the marks above the title do the same; on what the page
// claims the sweep stays the page's.
//   node tests/take-sweep.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8806, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const plain = (c) => `<body style="margin:0;background:${c};height:100vh"></body>`;
const CANVAS = `<body style="margin:0;background:#173042;overflow:hidden"><canvas id=c style="touch-action:none;width:100vw;height:100vh;display:block"></canvas><script>window.M=0;document.getElementById('c').addEventListener('pointermove',()=>M++)</script></body>`;
const PAGES = { y1926: ['1926', plain('#2b2018')], today: ['Today', plain('#0d1b2a')], toy: ['Toy', CANVAS], other: ['Other', plain('#26304a')] };
const card = (id) => ({ id, title: PAGES[id][0], tiffin: 'Sagrada Família', color: '#12202B', likes: 0 });
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: [{ ...card('y1926'), takes: [card('toy'), card('today')] }, { ...card('other'), tiffin: 'Banff' }] } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(' + Object.keys(PAGES).join('|') + ')(\\?.*)?$'), (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + 'iframe[title="1926"]').waitFor({ timeout: 30000 });
  await app.waitForTimeout(1500);
  const shot = (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sweep = async (from, to, steps = 12) => { await touch('touchStart', ...from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await app.waitForTimeout(16); } await touch('touchEnd'); await app.waitForTimeout(900); };
  const on = () => app.evaluate(() => ({ title: document.querySelector('.face[data-on] .info .title')?.textContent, take: document.querySelector('.face[data-on] .info .takes [aria-current]')?.getAttribute('aria-label') ?? null, tab: document.querySelector('.app .header [aria-selected="true"]')?.textContent ?? null }));
  const expectOn = async (title, why) => { await app.waitForFunction((t) => document.querySelector('.face[data-on] .info .title')?.textContent === t, title, { timeout: 3000 }).catch(async () => fail(why + ': ' + JSON.stringify(await on()))); };
  const wake = () => app.evaluate(() => document.querySelector('.app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  const R = {};

  // 1. The marks say three takes, the first shown.
  await wake(); R.start = await on(); await shot('takes-1-start');
  if (R.start.take !== 'Take 1 of 3') fail('no marks for three takes: ' + JSON.stringify(R.start));
  // 2. A sweep to the left steps the take.
  await sweep([330, 460], [60, 470]); await expectOn('Toy', 'a sweep left did not step the take'); await wake(); R.swept = await on(); await shot('takes-2-swept');
  // 3. On what the page claims (the Toy's canvas) the sweep sideways is neither the app's nor, out of focus, the page's (State A is
  //    looked at, owner 12-19): it steps no take and draws nothing; its takes are reached by keys and marks.
  const frame = await (await app.locator(ON + 'iframe[title="Toy"]').elementHandle()).contentFrame();
  const m0 = await frame.evaluate(() => window.M);
  await sweep([80, 450], [320, 460]); const m1 = await frame.evaluate(() => window.M);
  R.keep = { moves: m1 - m0, ...(await on()) };
  if (R.keep.title !== 'Toy' || R.keep.take !== R.swept.take || R.keep.moves !== 0) fail('the sideways drag on the canvas did something out of focus: ' + JSON.stringify(R.keep));
  // 4. The key → steps the take; ← goes back; → again.
  await app.keyboard.press('ArrowRight'); await expectOn('Today', '→ did not step the take');
  await app.keyboard.press('ArrowLeft'); await expectOn('Toy', '← did not step back');
  // 5. A mark is a way to its take.
  await wake(); await app.locator(ON + '.info .takes [aria-label="Take 3 of 3"]').click(); await expectOn('Today', 'the mark did not go to its take');
  // 6. Past the ends a sweep goes along the line as before (Mine ↔ Lounge here): never a take, never held on the subject.
  const tab0 = (await on()).tab;
  await sweep([330, 460], [60, 470]); await app.waitForTimeout(600); R.last = await on();
  if (R.last.tab === tab0) fail('past the last take the sweep did not go along the line: ' + JSON.stringify(R.last));
  await wake(); await app.locator(ON + '.info .takes [aria-label="Take 1 of 3"]').click(); await expectOn('1926', 'the first mark did not go to the first take');
  await sweep([60, 460], [330, 470]); await app.waitForTimeout(600);
  R.past = await on(); await shot('takes-3-past');
  if (R.past.tab !== tab0) fail('before the first take the sweep did not go back along the line: ' + JSON.stringify(R.past));
  console.log('take sweep e2e ok', JSON.stringify(R));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
