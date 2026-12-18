// Focus in a real browser: build the app, run the worker (wrangler dev), drive it with Playwright and real touch.
//   node tests/focus.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// A game page steered by a drag across the whole screen: out of focus the app takes the drag to turn pages; in focus nothing of the
// app covers it or takes its touches; one button leads back, and then the same drag turns the page again.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 8798, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
// Made pages (pg_): Mine has its gallery under them, where an Escape that only meant to leave focus must not fold the page.
const FIXTURES = { pg_steer: 'Steer the line', pg_first: 'Low tide, first light' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const fixtures = async (ctx) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(FIXTURES).map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/pg_(steer|first)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice('/play/pg_'.length);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    const html = readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8').replace('<head>', () => `<head><script>${BRIDGE}</script>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await fixtures(ctx);
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  const frame = app.locator(ON + 'iframe[title="Steer the line"]');
  const inside = await (await frame.elementHandle()).contentFrame();
  await inside.locator('#brake').waitFor();
  const box = await frame.boundingBox();
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sweep = async (from, to) => { await touch('touchStart', ...from); for (let i = 1; i <= 6; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6); await app.waitForTimeout(16); } await touch('touchEnd'); };
  const title = () => app.evaluate(() => document.querySelector('.face[data-on] .info .title')?.textContent);
  const slot = () => app.evaluate(() => [...document.querySelectorAll('.face')].findIndex((f) => f.hasAttribute('data-on')));
  const focused = () => app.evaluate(() => document.querySelector('.app').hasAttribute('data-focus'));
  const safeBox = () => inside.evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k)).join(' '));
  const mid = [box.x + box.width / 2, box.y + box.height / 2];

  // 1. The page says it is played with the hands: the rail's Focus button shows it. The app does not go in for the person.
  await app.waitForFunction(() => document.querySelector('.face[data-on] .rail [aria-label="Focus"]')?.hasAttribute('data-play'), null, { timeout: 5000 }).catch(() => fail('the rail does not show that the page is played with the hands'));
  if (await focused()) fail('the app went into focus on its own');
  // Out of focus the page runs under the whole screen and is told what the app draws over it (safe.ts boxOf, spec 12-16 ④).
  // Stepped back (data-calm) or not, the box is the header, the rail and the foot: the page does not move as they fade.
  const stageBox = async () => { const [t, r, bo, l] = (await safeBox()).split(' ').map(parseFloat); return t >= 56 && r >= 48 && bo >= 44 && l === 0; };
  if (!(await stageBox())) fail('out of focus the page is told ' + (await safeBox()));
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f1-before.png` });

  // 2. In focus: the header, rail, name and tiffins are gone and the page has the whole screen.
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => document.querySelector('.focus-exit').hasAttribute('data-on') && getComputedStyle(document.querySelector('.focus-exit')).opacity === '1', null, { timeout: 3000 });
  await app.waitForTimeout(400);
  const gone = await app.evaluate(() => ['.header', '.rail', '.info', '.tiffins'].map((q) => { const e = document.querySelector('.face[data-on] ' + q) ?? document.querySelector(q); return e ? getComputedStyle(e).visibility : 'none'; }));
  if (gone.some((v) => v !== 'hidden' && v !== 'none')) fail('the chrome is still there in focus: ' + gone);
  const full = await frame.boundingBox();
  if (Math.round(full.width) !== 390 || Math.round(full.height) !== 844 || full.x !== 0 || full.y !== 0) fail('the page does not have the whole screen: ' + JSON.stringify(full));
  // Nothing covers the page: sample the screen, and count what is on top that is neither the page nor the one button back.
  const covers = await app.evaluate(() => {
    const out = [], page = document.querySelector('.face[data-on] iframe[aria-hidden="false"]'), back = document.querySelector('.focus-exit');
    for (let y = 2; y < innerHeight; y += 22) for (let x = 2; x < innerWidth; x += 22) {
      const e = document.elementFromPoint(x, y);
      if (e && e !== page && !back.contains(e) && !e.matches('.edge[data-side="left"]')) out.push(`${x},${y}:${e.tagName}.${e.className}`);
    }
    return out;
  });
  if (covers.length) fail(`${covers.length} places on the page are covered in focus: ${covers.slice(0, 4)}`);
  const safe = await safeBox();
  // In focus the box holds the one button back (at the foot, under the thumb: the right edge), the edge a pull out starts on (the
  // left) and the device's own insets, nothing more.
  const ex = await app.evaluate(() => { const e = document.querySelector('.focus-exit'), r = e.getBoundingClientRect(); return { left: e.offsetLeft, top: e.offsetTop, w: innerWidth, h: innerHeight }; });
  const [ft, fr, fb, fl] = safe.split(' ').map(parseFloat);
  if (ft !== 0 || fr < ex.w - ex.left || fb !== 0 || fl !== 16) fail(`in focus the page is told ${safe}, the button back reaches ${ex.w - ex.left} in`);
  if (ex.top < ex.h * 2 / 3 - 44) fail(`the button back stands at ${ex.top}, above the thumb's third of ${ex.h}`);
  // The brake and the score are inside the safe box, and clear of the button back.
  const hud = await inside.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect().toJSON(); return { brake: r('#brake'), score: r('#hud') }; });
  const exit = await app.locator('.focus-exit i').boundingBox();
  const hit = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  if (hit(hud.brake, exit) || hit({ x: hud.score.x, y: hud.score.y, width: hud.score.width, height: hud.score.height }, exit)) fail('a control of the page lies under the button back');
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f2-focus.png` });

  // 3. Steering is the page's own: a drag across it reaches it and turns nothing of the app; a sweep sideways does not turn the cube.
  const was = { title: await title(), slot: await slot() };
  const m0 = await inside.evaluate(() => window.__moves);
  await sweep([mid[0], mid[1] + 200], [mid[0], mid[1] - 200]);
  await sweep([mid[0] - 120, mid[1]], [mid[0] + 120, mid[1]]);
  await app.waitForTimeout(900);
  const m1 = await inside.evaluate(() => window.__moves);
  if (m1 - m0 < 8) fail(`the page got ${m1 - m0} of the drag's moves`);
  if ((await title()) !== was.title || (await slot()) !== was.slot) fail('a drag in focus turned the app: ' + (await title()) + ' / slot ' + (await slot()));
  // The agent leans in on its own a few seconds after the first page (App.tsx LEAN_IN): in focus it waits.
  await app.waitForTimeout(3500);
  if (!(await focused())) fail('focus ended on its own');
  await app.keyboard.press('ArrowDown'); await app.waitForTimeout(500);
  if ((await title()) !== was.title) fail('a key turned the page in focus: ' + (await title()) + ', focus ' + (await focused()));

  // 3b. A pull from the left edge: a short one springs back and stays in focus; a long one leads out, and the page stands whole.
  const pull = async (to) => { await sweep([6, mid[1]], [to, mid[1]]); await app.waitForTimeout(500); };
  await pull(120);
  if (!(await focused())) fail('a short pull from the edge led out of focus');
  if (process.env.SHOTS) {
    await touch('touchStart', 6, mid[1]); for (let i = 1; i <= 6; i++) { await touch('touchMove', 6 + 25 * i, mid[1]); await app.waitForTimeout(16); }
    await app.waitForTimeout(100); await app.screenshot({ path: `${process.env.SHOTS}/f3-pulling.png` });
    await touch('touchMove', 20, mid[1]); await touch('touchEnd'); await app.waitForTimeout(500);
  }
  await pull(300);
  await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => fail('a long pull from the edge did not lead out of focus'));
  await app.waitForTimeout(500);
  if (await app.evaluate(() => getComputedStyle(document.querySelector('.face[data-on] .pages')).transform !== 'none')) fail('the page did not stand whole after the pull');
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'));
  await app.waitForTimeout(400);

  // 3c. A game listens for taps on its whole window: a still tap on it is the game's, and brings nothing of the app up.
  await touch('touchStart', mid[0], mid[1] - 100); await touch('touchEnd'); await app.waitForTimeout(500);
  if (await app.evaluate(() => document.querySelector('.app').hasAttribute('data-up'))) fail('a tap the game takes brought the marks up');

  // 4. The button brings the marks up and the page steps back clear of them; in them, Focus leads out. Escape and the system's
  //    back lead out too. The page is told its edges again, and the same drag turns it.
  await app.locator('.focus-exit').click();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-up'), null, { timeout: 2000 }).catch(() => fail('the button did not bring the marks up'));
  await app.waitForTimeout(600);
  const clear = await app.evaluate(() => { const g = document.querySelector('.face[data-on] .pages').getBoundingClientRect(), r = document.querySelector('.face[data-on] .rail').getBoundingClientRect(), h = document.querySelector('.header .end').getBoundingClientRect(); return { page: g.toJSON(), rail: r.left, head: h.bottom }; });
  if (clear.page.right > clear.rail || clear.page.top < clear.head) fail(`with the marks up the page lies under them: ${JSON.stringify(clear)}`);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f4-up.png` });
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 });
  await app.waitForTimeout(400);
  if (!(await stageBox())) fail('out of focus again the page is told ' + (await safeBox()));
  await app.locator(ON + '.rail [aria-label="Focus"]').waitFor({ state: 'visible' });
  await sweep([mid[0], mid[1] + 200], [mid[0], mid[1] - 200]);
  await app.waitForFunction(() => document.querySelector('.face[data-on] .info .title')?.textContent === 'Low tide, first light', null, { timeout: 4000 }).catch(() => fail('out of focus an upward drag did not turn the page'));
  // Escape leads out too.
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'));
  await app.keyboard.press('Escape');
  await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => fail('Escape did not lead out of focus'));
  // Escape pressed in the page (the bridge hands it up) leads out of focus and no further: the page stays, not folded into the gallery.
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'));
  const deep = await (await app.locator(ON + 'iframe[aria-hidden="false"]').elementHandle()).contentFrame();
  await deep.locator('body').click({ position: { x: 200, y: 300 } });
  await app.keyboard.press('Escape');
  await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => fail('Escape in the page did not lead out of focus'));
  await app.waitForTimeout(800);
  if (await app.evaluate(() => document.documentElement.hasAttribute('data-floor'))) fail('Escape in the page left focus and folded the page into the gallery');
  // A page of words takes no tap: in focus a still tap on it brings the marks up; a sweep down on the page stepped back, or a tap
  // on it, puts them away and it fills the screen again, still in focus.
  const isUp = () => app.evaluate(() => document.querySelector(".app").hasAttribute("data-up"));
  await app.locator(ON + '.rail [aria-label="Focus"]').click();
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'));
  await app.waitForTimeout(400);
  const tap = async () => { await touch('touchStart', mid[0], mid[1] - 150); await touch('touchEnd'); await app.waitForTimeout(600); };
  await tap();
  if (!(await isUp())) fail('a tap on a page of words in focus did not bring the marks up');
  await sweep([mid[0], mid[1] - 100], [mid[0], mid[1] + 60]);
  await app.waitForTimeout(600);
  if ((await isUp()) || !(await focused())) fail('a sweep down on the page stepped back did not bring it back to the whole screen');
  await tap();
  if (!(await isUp())) fail('a second tap did not bring the marks up again');
  await tap();
  if ((await isUp()) || !(await focused())) fail('a tap on the page stepped back did not bring it back to the whole screen');
  if (await app.evaluate(() => getComputedStyle(document.querySelector('.face[data-on] .pages')).transform !== 'none')) fail('the page did not stand whole again');
  await app.keyboard.press('Escape');
  // 5. The rail with its Focus button fits on the simulated iPhone classes, in light and dark, in Mine and in the Lounge (the tallest rail:
  //    comments and a fork too): below the header, above the foot, and in focus the page has the whole screen with one button back.
  for (const name of ['iPhone SE (3rd gen)', 'iPhone 14', 'iPhone 15 Pro Max']) for (const scheme of ['light', 'dark']) for (const tab of ['Mine', 'Lounge']) {
    const c = await browser.newContext({ ...devices[name], colorScheme: scheme });
    await fixtures(c);
    const p = await c.newPage();
    await p.goto(BASE + '/');
    await p.getByRole('tab', { name: tab }).click();
    await p.locator(ON + '.rail [aria-label="Focus"]').waitFor();
    await p.waitForTimeout(900);
    const at = `${name} ${scheme} ${tab}`;
    const r = await p.evaluate(() => {
      const box = (q) => { const e = document.querySelector(q); return e ? e.getBoundingClientRect().toJSON() : null; };
      return { rail: box('.face[data-on] .rail'), head: box('.header .end'), foot: box('.face[data-on] .tiffins'), info: box('.face[data-on] .info'), h: innerHeight };
    });
    if (r.rail.top < r.head.bottom + 4) fail(`${at}: the rail reaches the header (${r.rail.top} < ${r.head.bottom})`);
    if (r.foot && r.rail.bottom > r.foot.top - 4) fail(`${at}: the rail reaches the tiffins (${r.rail.bottom} > ${r.foot.top})`);
    if (r.rail.bottom > r.h - 4) fail(`${at}: the rail runs off the screen`);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/c-${name.replace(/\W+/g, '-')}-${scheme}-${tab}.png` });
    if (tab === 'Mine') {
      await p.locator(ON + '.rail [aria-label="Focus"]').click();
      await p.waitForFunction(() => document.querySelector('.focus-exit').hasAttribute('data-on'));
      await p.waitForTimeout(500);
      const f = await p.evaluate(() => ({ exit: document.querySelector('.focus-exit i').getBoundingClientRect().toJSON(), page: document.querySelector('.face[data-on] iframe[aria-hidden="false"]').getBoundingClientRect().toJSON(), w: innerWidth, h: innerHeight }));
      if (Math.round(f.page.width) !== f.w || Math.round(f.page.height) !== f.h) fail(`${at}: in focus the page is ${f.page.width}×${f.page.height}, not ${f.w}×${f.h}`);
      if (f.exit.right > f.w || f.exit.top < 0) fail(`${at}: the button back is off the screen`);
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/c-${name.replace(/\W+/g, '-')}-${scheme}-focus.png` });
    }
    await c.close();
  }
  console.log('focus e2e ok', JSON.stringify({ moves: m1 - m0 }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
