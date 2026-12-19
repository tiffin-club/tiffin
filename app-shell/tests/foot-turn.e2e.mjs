// The foot turns the page in a real browser (#569): build the app, run the worker (wrangler dev), drive it with real touch (CDP).
//   node tests/foot-turn.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// A canvas page that claims every drag: a sweep along the foot, its arrows and a dot all turn it the way a key does; once the page
// has claimed a touch a thin edge of the stage is the app's; in focus none of these is there.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8799, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const PAGES = {
  draw: ['Draw on the tide', '<body style="margin:0;background:#173042;overflow:hidden"><canvas id=c style="touch-action:none;width:100vw;height:100vh;display:block"></canvas><script>window.__strokes=0;const c=document.getElementById("c");c.addEventListener("pointermove",()=>window.__strokes++);</script></body>'],
  ferry: ['The ferry', '<body style="margin:0;background:#26304a;height:100vh"></body>'],
  wall: ['The sea wall', '<body style="margin:0;background:#2a3a2a;height:100vh"></body>'],
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(PAGES).map(([id, [title]]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(draw|ferry|wall)(\\?.*)?$'), (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    return r.fulfill({ body: `<!doctype html><html><head><script>${BRIDGE}</script></head>${PAGES[id][1]}</html>`, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.locator(ON + 'iframe[title="Draw on the tide"]').waitFor();
  await app.waitForTimeout(1200);
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sweep = async (from, to) => { await touch('touchStart', ...from); for (let i = 1; i <= 8; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await app.waitForTimeout(16); } await touch('touchEnd'); };
  const title = () => app.evaluate(() => document.querySelector('.face[data-on] .info .title')?.textContent);
  const settled = () => app.evaluate(() => document.querySelector('.face[data-on] .pages').hasAttribute('data-settle'));
  const to = async (t, why) => { await app.waitForFunction((t) => document.querySelector('.face[data-on] .info .title')?.textContent === t, t, { timeout: 3000 }).catch(async () => fail(`${why}: on "${await title()}", not "${t}"`)); };
  const shot = (n) => process.env.SHOTS && app.screenshot({ path: `${process.env.SHOTS}/${n}.png` });

  // 1. At rest: an arrow at each end, each dot a reach of at least 24 by 44.
  const reach = await app.evaluate(() => [...document.querySelectorAll('.face[data-on] .info button')].map((b) => [b.getAttribute('aria-label'), Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]));
  if (reach[0][0] !== 'Previous page' || reach.at(-1)[0] !== 'Next page' || reach[0][1] < 40 || reach[0][2] < 44) fail('no arrows at the foot: ' + JSON.stringify(reach));
  if (reach.slice(1, -1).some(([, w, h]) => w < 24 || h < 44)) fail('a dot reaches less than 24 by 44: ' + JSON.stringify(reach));
  await shot('1-foot-at-rest');

  // 2. A sweep to the left along the foot goes on, the way a key turns (the page settles); it does not follow the finger.
  const foot = await app.locator(ON + '.info').boundingBox();
  const fy = foot.y + 20;
  await sweep([foot.x + foot.width - 10, fy], [foot.x + foot.width - 150, fy]);
  await to('The ferry', 'a sweep along the foot');
  if (!(await settled())) fail('the sweep along the foot did not play the turn');
  await shot('3-after-foot-release');
  // A sweep to the right goes back; a tap on the foot's words does nothing.
  await sweep([foot.x + 20, fy], [foot.x + 170, fy]);
  await to('Draw on the tide', 'a sweep to the right along the foot');
  await app.waitForTimeout(500);
  await touch('touchStart', foot.x + 40, foot.y + 8); await touch('touchEnd'); await app.waitForTimeout(500);
  if ((await title()) !== 'Draw on the tide') fail('a still tap on the foot turned the page');

  // 3. The arrows and a dot take the same way.
  await app.locator(ON + '.info [aria-label="Next page"]').tap();
  await to('The ferry', 'the next arrow');
  await app.waitForTimeout(500);
  await app.locator(ON + '.info [aria-label="Previous page"]').tap();
  await to('Draw on the tide', 'the previous arrow');
  await app.waitForTimeout(500);
  await app.locator(ON + '.info [aria-label^="Page 3:"]').tap();
  await to('The sea wall', 'the third dot');
  if (!(await settled())) fail('the dot did not play the turn');
  await app.waitForTimeout(500);
  await app.locator(ON + '.info [aria-label^="Page 1:"]').tap();
  await to('Draw on the tide', 'the first dot');
  await app.waitForTimeout(700);

  // 4. Out of focus the canvas is looked at, not drawn on (State A, docs/INTERACTION_SPEC.md §1, owner 12-19): a sideways drag
  // reaches nothing of it and turns no page; once it has claimed a touch, an edge of the stage turns the page too.
  const s0 = await (await (await app.locator(ON + 'iframe[title="Draw on the tide"]').elementHandle()).contentFrame()).evaluate(() => window.__strokes);
  await sweep([80, 500], [320, 510]);
  await app.waitForTimeout(500);
  if ((await title()) !== 'Draw on the tide') fail('a sideways drag on the canvas turned the page');
  const s1 = await (await (await app.locator(ON + 'iframe[title="Draw on the tide"]').elementHandle()).contentFrame()).evaluate(() => window.__strokes);
  if (s1 - s0 !== 0) fail(`out of focus the canvas got ${s1 - s0} moves of the drag`);
  if ((await app.locator(ON + '.pages .edge').count()) !== 2) fail('no edges after the page claimed a touch');
  await sweep([6, 560], [6, 260]);
  await shot('4-edge-swipe-canvas');
  await to('The ferry', 'an upward sweep on the left edge');
  await app.waitForTimeout(500);
  if ((await app.locator(ON + '.pages .edge').count()) !== 0) fail('a page that claimed nothing has edges');
  await app.locator(ON + '.info [aria-label="Previous page"]').tap();
  await to('Draw on the tide', 'back to the canvas');
  await app.waitForTimeout(600);
  // An upward drag on the canvas itself turns the page: the app owns the axis its pages turn along.
  await sweep([200, 600], [200, 250]);
  await to('The ferry', 'an upward drag on the canvas');
  await app.locator(ON + '.info [aria-label="Previous page"]').tap();
  await to('Draw on the tide', 'back to the canvas again');
  await app.waitForTimeout(600);

  // 5. In focus: no foot, no edge; a sweep where they were turns nothing.
  await sweep([200, 500], [220, 520]);
  await app.locator(ON + '.rail [aria-label="Focus"]').tap();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'));
  await app.waitForTimeout(500);
  await sweep([200, 500], [220, 520]);
  if ((await app.locator(ON + '.pages .edge').count()) !== 0) fail('the edges are there in focus');
  const top = await app.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [6, 500]);
  if (top !== 'IFRAME') fail('in focus the left edge is ' + top);
  if (await app.evaluate(() => getComputedStyle(document.querySelector('.face[data-on] .info')).visibility) !== 'hidden') fail('the foot is there in focus');
  await sweep([6, 560], [6, 260]);
  await sweep([foot.x + foot.width - 10, fy], [foot.x + foot.width - 150, fy]);
  await app.waitForTimeout(700);
  if ((await title()) !== 'Draw on the tide') fail('a sweep in focus turned the page');
  await shot('5-focus');
  console.log('foot-turn e2e ok', JSON.stringify({ strokes: s1 - s0 }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
