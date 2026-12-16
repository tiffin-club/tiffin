// State A / State B probe (docs/INTERACTION_SPEC.md §1): node probe.mjs <base> <outdir> <prefix>   (run from app-shell)
// Fixture pages through ctx.route, the bridge built from this checkout, real CDP touch at 390x844.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const CWD = process.cwd();
const { chromium } = createRequire(CWD + '/package.json')('playwright');
const BASE = process.argv[2], OUT = process.argv[3], P = process.argv[4] || 'before';
mkdirSync(OUT, { recursive: true });
const { bridgeModule } = await import(CWD + '/scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src blob: data:; frame-ancestors " + BASE;
const HUD = `<div id=hud style="position:fixed;top:var(--tf-safe-top,0px);right:var(--tf-safe-right,0px);padding:8px 12px;background:#ff0;color:#000;font:600 14px system-ui">SCORE 42</div>`;
const CANVAS = `<body style="margin:0;background:#173042;overflow:hidden">${HUD}<canvas id=c style="touch-action:none;width:100vw;height:100vh;display:block"></canvas><script>window.M={down:0,move:0};const c=document.getElementById('c'),x=c.getContext('2d');c.width=innerWidth;c.height=innerHeight;x.strokeStyle='#7fd';x.lineWidth=4;let d=0;c.addEventListener('pointerdown',e=>{M.down++;d=1;x.beginPath();x.moveTo(e.clientX,e.clientY)});c.addEventListener('pointermove',e=>{M.move++;if(d){x.lineTo(e.clientX,e.clientY);x.stroke()}});c.addEventListener('pointerup',()=>d=0);</script></body>`;
const PAGES = {
  pg_cnv: ['Canvas: draw with a finger', CANVAS],
  pg_two: ['Second page', `<body style="margin:0;background:#26304a;color:#fff;font:600 24px system-ui;display:grid;place-items:center;height:100vh">second</body>`],
  pg_three: ['Third page', `<body style="margin:0;background:#3a1d1d;color:#fff;font:600 24px system-ui;display:grid;place-items:center;height:100vh">third</body>`],
};
const ids = Object.keys(PAGES);
const R = { base: BASE };
const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true, colorScheme: 'dark' });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: ids.map((id) => ({ id, title: PAGES[id][0], tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(' + ids.join('|') + ')(\\?.*)?$'), (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + `iframe[title="${PAGES.pg_cnv[0]}"]`).waitFor({ timeout: 30000 });
  await app.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sweep = async (from, to, steps = 10) => { await touch('touchStart', ...from); for (let i = 1; i <= steps; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await app.waitForTimeout(16); } await touch('touchEnd'); };
  const title = () => app.evaluate(() => document.querySelector('.face[data-on] .info .title')?.textContent);
  const state = () => app.evaluate(() => { const a = document.querySelector('.app'); return { calm: a.hasAttribute('data-calm'), focus: a.hasAttribute('data-focus') }; });
  const frame = async () => (await app.locator(ON + `iframe[title="${PAGES.pg_cnv[0]}"]`).elementHandle())?.contentFrame();
  const shot = (n) => app.screenshot({ path: `${OUT}/${P}-${n}.png` });
  // Start awake: the agent's lean-in has come and gone, a touch on the app wakes the marks.
  await app.waitForTimeout(4000);
  await app.evaluate(() => document.querySelector('.app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await app.waitForTimeout(300);
  R.rest = { title: await title(), ...(await state()) };
  await shot('1-rest');
  // 1. A first touch on the page (State A): do the marks step back by themselves?
  await touch('touchStart', 195, 500); await app.waitForTimeout(120); await touch('touchEnd'); await app.waitForTimeout(400);
  R.afterTap = { title: await title(), ...(await state()) };
  await shot('2-after-first-tap');
  if (R.afterTap.focus) { await app.keyboard.press('Escape'); await app.waitForTimeout(500); }
  // 2. A vertical sweep up on the canvas (State A): does the platform turn the page?
  const m0 = await (await frame()).evaluate(() => ({ ...window.M }));
  await sweep([195, 620], [195, 220]); await app.waitForTimeout(900);
  R.verticalOnCanvas = { title: await title(), turned: (await title()) !== R.rest.title, ...(await state()) };
  await shot('3-after-vertical-sweep');
  if (R.verticalOnCanvas.turned) { await app.keyboard.press('ArrowUp'); await app.waitForTimeout(900); }
  // 3. A sideways drag on the canvas: the page keeps it (its pointermove count rises, the page stays).
  const ma = await (await frame()).evaluate(() => ({ ...window.M }));
  await sweep([80, 450], [320, 470]); await app.waitForTimeout(600);
  const mb = await (await frame()).evaluate(() => ({ ...window.M }));
  R.sidewaysOnCanvas = { title: await title(), pageMoves: mb.move - ma.move, ...(await state()) };
  if ((await state()).focus) { await app.keyboard.press('Escape'); await app.waitForTimeout(500); }
  // 4. State B: entered by the rail's Focus; the exit and the HUD inside the safe box, apart.
  await app.locator(ON + '.rail [aria-label="Focus"]').click({ force: true });
  await app.waitForTimeout(800);
  const f = await frame();
  R.focus = {
    ...(await state()),
    safe: await f.evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k)).join(' ')),
    exit: await app.evaluate(() => { const r = document.querySelector('.focus-exit').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }),
    hud: await f.evaluate(() => { const r = document.getElementById('hud').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }),
  };
  const [el, et, er, eb] = R.focus.exit, [hl, ht, hr, hb] = R.focus.hud;
  R.focus.overlap = hl < er && hr > el && ht < eb && hb > et;
  const mf0 = await f.evaluate(() => ({ ...window.M }));
  await sweep([195, 620], [195, 220]); await app.waitForTimeout(600);
  const mf1 = await f.evaluate(() => ({ ...window.M }));
  R.focus.verticalKeptByPage = { pageMoves: mf1.move - mf0.move, title: await title() };
  await shot('4-focus');
  await app.keyboard.press('Escape'); await app.waitForTimeout(500);
  R.afterEsc = await state();
  R.m0 = m0;
} finally {
  writeFileSync(`${OUT}/${P}.json`, JSON.stringify(R, null, 2));
  console.log(JSON.stringify(R, null, 2));
  await browser.close();
}
