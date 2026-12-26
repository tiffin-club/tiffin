// Focus in a real browser: build the app, run the worker (wrangler dev), drive it with Playwright and real touch.
//   node tests/focus.e2e.mjs        (SHOTS=<dir> to keep screenshots)
// A game page steered by a drag across the whole screen (docs/INTERACTION_SPEC.md §1). On the Lounge's card (A) the app has the finger:
// a tap opens the reel; there a tap brings the rail, a swipe turns, a slow press breaks through into Focus. In Focus (B) nothing of the app covers the
// page or takes its touches but the thin edges; Escape opens the pause menu; its Leave, ✕, the system's back and a pull down from the top lead back to that work in the reel.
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
// Made pages (pg_), two chapters of one tiffin: the Lounge opens on the first.
const FIXTURES = { pg_steer: 'Steer the line', pg_first: 'Low tide, first light' };
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const fixtures = async (ctx) => {
  // Greeted already: tiffin's hello lies over the header for its five seconds.
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: Object.entries(FIXTURES).map(([id, title]) => ({ id, title, tiffin: 'Fixtures', color: '#12202B', likes: 0 })) } }));
  await ctx.route(new RegExp('^' + BASE + '/play/pg_(steer|first)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice('/play/pg_'.length);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    const html = readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8').replace('<head>', () => `<head><script>${BRIDGE}</script>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
};
/** The Lounge's card playing in the grid; the work the reel stands on (Reel.tsx), its page playing in place (InPlace.tsx); and the page in Focus: that work's own frame grown into it, or Focus's. */
const GRID = '.face[data-face="lounge"][data-on] .work[data-plays] .card-live[data-drawn]', LEAF = '.reel .leaf[data-rel="0"] ';
const LIVE = LEAF + '.card-live', FOCUSED = '.player-stage iframe[aria-hidden="false"], .card-live[data-focus]';
/** A page and its finger: real touches, by the browser's own input. */
const hand = async (ctx, p) => {
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await p.waitForTimeout(60); await touch('touchEnd'); };
  const sweep = async (from, to) => { await touch('touchStart', ...from); for (let i = 1; i <= 6; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6); await p.waitForTimeout(16); } await touch('touchEnd'); };
  const focused = () => p.evaluate(() => document.querySelector('.app').hasAttribute('data-focus'));
  const chrome = () => p.evaluate(() => (document.querySelector('.app').getAttribute('data-chrome') === 'off' ? 'off' : 'on'));
  /** The slow press on the card that breaks through its shield (shield.ts), the finger lifted after it has. */
  const press = async (x, y, at = '', ms = 1000) => {
    await touch('touchStart', x, y); await p.waitForTimeout(ms); await touch('touchEnd');
    await p.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => fail(`${at}a slow press on the card did not break through into Focus`));
  };
  const chromeOff = (at = '') => p.waitForFunction(() => document.querySelector('.app').getAttribute('data-chrome') === 'off', null, { timeout: 5000 }).catch(() => fail(`${at}the rail and ✕ stayed over the page in Focus`));
  /** The mouse at the page's top edge brings the rail and ✕ in Focus, as a short tap there does; over a game the ⋯ up there does, once the hands are off it. */
  const reveal = async () => {
    if (await chrome() === 'off' && await p.evaluate(() => document.querySelector('.app').hasAttribute('data-game') && !document.querySelector('.app').hasAttribute('data-pair-over'))) { await p.locator('.focus-more').click({ timeout: 6000 }); await p.waitForTimeout(300); return; }
    for (let i = 0; i < 12 && await chrome() === 'off'; i++) { await p.mouse.move(150 + i * 7, 20); await p.mouse.move(160 + i * 7, 24); await p.waitForTimeout(550); }
    await p.waitForTimeout(300);
  };
  return { touch, tap, sweep, focused, chrome, press, chromeOff, reveal };
};
const hit = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** Where the app's marks of Focus stand: its rail, ✕ as drawn, and the page's place. */
const marksOf = (p) => p.evaluate(() => Object.fromEntries(Object.entries({ rail: '.rail', close: '.focus-exit i', pause: '.focus-pause i', place: '.place' }).map(([k, q]) => [k, document.querySelector(q)?.getBoundingClientRect().toJSON() ?? null])));
const browser = await chromium.launch();
try {
  await up();
  // 0. A heavy game (staging, 12-23): drawn while it still fetches, its first press is already the game's, and brings nothing of the
  //    app's; and marks called again in the very moment they go are counted once more, and go.
  {
    const c = await browser.newContext({ ...devices['iPhone 14'] }); await fixtures(c);
    await c.route(BASE + '/slow.png', async (r) => { await new Promise((ok) => setTimeout(ok, 9000)); await r.fulfill({ status: 404 }).catch(() => {}); });
    await c.route(new RegExp('^' + BASE + '/play/pg_steer(\\?.*)?$'), (r) => r.fulfill({ body: readFileSync(new URL('./fixtures/pages/steer.html', import.meta.url), 'utf8').replace('<head>', () => `<head><script>${BRIDGE}</script>`).replace('</body>', '<img src="/slow.png" alt=""></body>'), headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } }));
    await c.addInitScript(() => {
      if (window !== top) return;
      const later = window.setTimeout.bind(window);
      window.setTimeout = (f, ms, ...a) => later(() => { f(...a); if (window.__again && (ms === 3000 || ms === 5000)) { window.__again = false; dispatchEvent(new MessageEvent('message', { data: { tiffin: 'tap', touch: false }, source: document.querySelector('.player-stage iframe').contentWindow })); } }, ms);
    });
    const p = await c.newPage(), h = await hand(c, p);
    await p.goto(BASE + '/?p=pg_steer', { waitUntil: 'commit' });
    await p.waitForFunction(() => document.querySelector('.player-stage .wait')?.hasAttribute('data-gone'), null, { timeout: 12000 }).catch(() => fail('the heavy game never drew'));
    await p.waitForTimeout(300);
    // The first sends away what was said as it opened; the next would call it back, were the press not the game's.
    for (const n of [1, 2]) { await h.tap(195, 420); await p.waitForTimeout(500); if ((await h.chrome()) !== 'off') fail(`press ${n} on a game still fetching left the app's marks over it`); }
    await h.reveal();
    await p.evaluate(() => { window.__again = true; });
    await p.waitForFunction(() => !window.__again, null, { timeout: 8000 }).catch(() => fail('the marks\' time never ran out'));
    await h.chromeOff('called again as they went, ');
    await c.close();
  }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  await fixtures(ctx);
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const { touch, tap, sweep, focused, chrome, press, chromeOff, reveal } = await hand(ctx, app);
  await app.locator(GRID).waitFor({ timeout: 10000 }).catch(() => fail('the Lounge does not open on a card playing its page in place'));
  const headerShown = () => app.evaluate(() => { const c = getComputedStyle(document.querySelector('.header')); return c.visibility !== 'hidden' && c.opacity !== '0'; });
  if (await focused()) fail('the app went into focus on its own');
  if (!(await headerShown())) fail('the header is away over the grid');
  // A slow press in the grid is a tap that took its time: it opens the reel and goes no further (owner 12-25).
  await touch('touchStart', 195, 422); await app.waitForTimeout(1000); await touch('touchEnd'); await app.waitForTimeout(700);
  if (await focused() || await app.locator('.rail').count()) fail('a press in the grid went past the reel');
  if (!(await app.locator('.reel').count())) await tap(195, 422);
  await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 10000 }).catch(() => fail('a tap on a card does not open the reel on its page'));
  const cardOn = () => app.evaluate((q) => document.querySelector(q)?.dataset.page, LEAF + '.card');
  if ((await cardOn()) !== 'pg_steer') fail('the Lounge opened on ' + (await cardOn()));
  const inside = await (await app.locator(LIVE).elementHandle()).contentFrame();
  await inside.locator('#brake').waitFor();
  // What the game hears of a finger, whatever it does with it; and a mark on this very load of it.
  await inside.evaluate(() => { window.__same = 1; window.__heard = 0; for (const k of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'click']) addEventListener(k, () => { window.__heard++; }, { capture: true, passive: true }); });
  const heard = () => inside.evaluate(() => window.__heard), moves = () => inside.evaluate(() => window.__moves);
  const inFocus = () => new URL(app.url()).searchParams.get('p');
  const safeBox = () => inside.evaluate(() => ['top', 'right', 'bottom', 'left'].map((k) => getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-' + k)).join(' '));
  const mid = [195, 422];
  /** Out of Focus, and no further: the reel on the work left, no header over it, the address the home's. */
  const isOut = async (how, card) => {
    await app.waitForFunction(() => !document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => fail(`${how} did not lead out of Focus`));
    await app.waitForTimeout(500);
    if ((await cardOn()) !== card) fail(`${how} led to ${await cardOn()}, not back to the card of ${card}`);
    if (await headerShown()) fail(`${how} led past the reel, to the header`);
    if (inFocus() !== null) fail(`${how} kept the page in the address: ${app.url()}`);
    if (await app.locator('.player-stage iframe, .card-live[data-focus]').count()) fail(`${how} left a page in Focus's place`);
  };

  /** Escape opens the pause menu, and up from Resume is Leave (Pause.tsx). */
  const leaves = async () => {
    await app.keyboard.press('Escape');
    await app.locator('.pause').waitFor({ timeout: 2000 }).catch(() => fail('Escape in Focus did not open the pause menu'));
    if (!(await focused())) fail('Escape led out of Focus instead of opening the menu');
    await app.keyboard.press('ArrowUp'); await app.keyboard.press('Enter');
  };

  // 1. In the reel the page plays and hears nothing of the finger; the app does not go into Focus for the person.
  if (await focused()) fail('the app went into focus on its own');
  if (await headerShown()) fail('the header stands over the reel');
  // Nothing of the app's lies over the card (M6): the page is told the device's own edges alone, and this browser has none.
  const boxInCard = await safeBox();
  if (boxInCard.split(' ').some((v) => parseFloat(v) !== 0)) fail(`in its card the page is told ${boxInCard}`);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f1-card.png` });
  // A quick tap brings up the work's rail, never Focus (its Open is the press's button, 4).
  await tap(...mid);
  const open = app.locator('.rail').getByRole('button', { name: 'Open' });
  await open.waitFor({ timeout: 2000 }).catch(() => fail('a quick tap did not bring up the work\'s rail'));
  await app.waitForTimeout(600);
  if (await focused()) fail('a quick tap went into Focus');
  await app.keyboard.press('Escape');
  await open.waitFor({ state: 'detached', timeout: 2000 }).catch(() => fail('Escape did not put the work\'s rail away'));
  if (await heard()) fail(`the game heard ${await heard()} of the touches that were the card's`);
  // A slow drag is no press, though its first step is the slop to the pixel (10 px, 50 ms apart: held past the breach). The system takes the finger, so nothing turns.
  await touch('touchStart', 200, 600);
  for (let i = 1; i <= 12; i++) { await touch('touchMove', 200, 600 - 10 * i); await app.waitForTimeout(50); }
  if (await focused()) fail('a slow drag broke through into Focus');
  await touch('touchCancel');
  await app.waitForTimeout(900);
  // A slow press is the way in, and the game hears none of it, nor of the finger's lift after it broke through (however late, 4); the page goes on, not loaded again (#907).
  await press(...mid);
  await app.waitForTimeout(500);
  if (await heard()) fail(`the press that led in reached the game (${await heard()})`);
  if (inFocus() !== 'pg_steer') fail('the address does not name the page in Focus: ' + app.url());
  const frame = app.locator(FOCUSED);
  if ((await frame.count()) !== 1 || !(await (await (await frame.elementHandle()).contentFrame()).evaluate(() => window.__same === 1))) fail('Focus loaded the page again instead of going on with the card\'s');

  // 2. Entering shows the rail and ✕ once, and they go by themselves (owner 12-21); then the page has the whole screen, alone.
  if ((await chrome()) !== 'on') fail('entering Focus did not show the way out');
  await chromeOff();
  await app.waitForTimeout(400);
  const gone = await app.evaluate(() => ['.header'].map((q) => { const e = document.querySelector(q); return e ? getComputedStyle(e).visibility : 'none'; }));
  if (gone.some((v) => v !== 'hidden' && v !== 'none')) fail('the chrome is still there in focus: ' + gone);
  const seenMarks = await app.evaluate(() => ['.rail', '.place'].map((q) => getComputedStyle(document.querySelector(q)).opacity));
  if (seenMarks.some((o) => o !== '0')) fail('the rail or the page\'s place still shows over the page: ' + seenMarks);
  // ✕ stays while no hand is on the game (owner 12-23): there is always a way out.
  if ((await app.evaluate(() => getComputedStyle(document.querySelector('.focus-exit')).opacity)) !== '1') fail('✕ is not there while the rail is away');
  const full = await frame.boundingBox();
  if (Math.round(full.width) !== 390 || Math.round(full.height) !== 844 || full.x !== 0 || full.y !== 0) fail('the page does not have the whole screen: ' + JSON.stringify(full));
  // Nothing covers the page: sample the screen, and count what is on top that is neither the page nor, on the screen's outer 16 px, the edge a sweep begins on.
  const covering = () => app.evaluate((q) => {
    const out = [], page = document.querySelector(q);
    for (let y = 2; y < innerHeight; y += 22) for (const x of [2, 15, ...Array.from({ length: Math.ceil((innerWidth - 40) / 22) }, (_, i) => 18 + i * 22), innerWidth - 18, innerWidth - 15, innerWidth - 2]) {
      const e = document.elementFromPoint(x, y);
      if (e === page || e?.closest('.focus-exit, .focus-more') || (e?.classList.contains('edge') && (x < 16 || x >= innerWidth - 16))) continue;
      out.push({ at: `${x},${y}:${e?.tagName}.${e?.className}`, mark: Boolean(e?.closest('.rail, .focus-exit, .focus-pause, .place')) });
    }
    return out;
  }, FOCUSED);
  const covers = await covering();
  if (covers.length) fail(`${covers.length} places on the page are covered in focus: ${covers.slice(0, 4).map((c) => c.at)}`);
  const safe = await safeBox();
  // Over a game the box is the device's own alone: the foot is the game's, and the close stands at the top edge, where the game has nothing (owner 12-26).
  // The rail comes over the page and goes, so it takes no width (owner 12-25): the page has the screen from side to side.
  const ex = await app.evaluate(() => { const r = document.querySelector('.focus-exit').getBoundingClientRect(); return { left: r.left, top: r.top }; });
  if (safe.split(' ').some((v) => parseFloat(v) !== 0)) fail(`in focus the game is told ${safe}, and all of the screen is its own`);
  if (ex.top > 48) fail(`the close stands at ${ex.left},${ex.top}, not at the top edge`);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f2-focus.png` });

  // 3. Steering is the page's own: a drag across it reaches it, turns nothing of the app and brings nothing of it up.
  const m0 = await moves();
  await sweep([mid[0], mid[1] + 200], [mid[0], mid[1] - 200]);
  await sweep([mid[0] - 120, mid[1]], [mid[0] + 120, mid[1]]);
  await app.waitForTimeout(900);
  const m1 = await moves();
  if (m1 - m0 < 8) fail(`the page got ${m1 - m0} of the drag's moves`);
  if (inFocus() !== 'pg_steer' || (await cardOn()) !== 'pg_steer') fail(`a drag in focus turned the app: ${app.url()} over the card of ${await cardOn()}`);
  if ((await chrome()) !== 'off') fail('a drag in focus brought the rail and ✕ over the page');
  // Nothing ends it on its own.
  await app.waitForTimeout(3500);
  if (!(await focused())) fail('focus ended on its own');
  // Its arrow keys are the game's from the first (owner 12-23: → went on to the next work), with nothing clicked before; after a
  // click the game answers itself; and after a button of the rail pressed with the mouse. Ctrl with → is still the way on.
  const steers = async (when) => {
    const had = (await inside.evaluate(() => window.__keys)).length, keys = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'];
    for (const k of keys) await app.keyboard.press(k);
    await app.waitForTimeout(700);
    if (inFocus() !== 'pg_steer' || !(await focused())) fail(`${when}, an arrow key turned the page in focus: ${app.url()}, focus ${await focused()}`);
    const got = (await inside.evaluate(() => window.__keys)).slice(had);
    if (got.join() !== keys.join()) fail(`${when}, the game heard ${got.join() || 'none'} of its arrow keys`);
  };
  await steers('on entering');
  await app.mouse.click(200, 300); await steers('after a click on the game');
  await reveal(); await app.locator('.rail').getByRole('button', { name: /^Share/ }).click(); await app.waitForTimeout(300);
  await steers('after a button of the rail');
  await app.locator('.notice').waitFor({ state: 'detached', timeout: 10000 }).catch(() => fail('the note of the link copied stayed'));
  await chromeOff();

  // 3c. In focus a tap, a click, a key or a moving mouse on a game is the game's, and brings nothing of the app's over it (owner
  //     12-23); a tap at its top edge brings the rail and ✕: it stays in focus, the header stays away. Played on, they go at once.
  const h0 = await heard();
  await tap(mid[0], mid[1] - 100); await app.waitForTimeout(500);
  if ((await heard()) <= h0) fail('a tap in focus did not reach the game');
  if ((await chrome()) !== 'off') fail('a tap in the game brought the app\'s marks over it');
  for (let i = 0; i < 6; i++) { await app.mouse.move(100 + i * 20, 300 + i * 10); await app.waitForTimeout(250); if ((await chrome()) !== 'off') fail('a mouse moving over the game brought the app\'s marks over it'); }
  // A grip at that edge says so while they are away (owner 12-23: how is the menu brought back?), and goes as they come.
  const grip = () => app.evaluate(() => { const e = document.querySelector('.focus-grip'), r = e?.getBoundingClientRect(); return e ? { seen: Number(getComputedStyle(e).opacity) > 0.5, x: r.x + r.width / 2, y: r.y + r.height / 2 } : { seen: false }; });
  await tap(mid[0], mid[1] - 100); await app.waitForTimeout(400);
  const g = await grip();
  if (!g.seen || Math.abs(g.x - 195) > 1 || g.y > 48) fail('no grip at the game\'s top edge while the marks are away: ' + JSON.stringify(g));
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f3-grip.png` });
  await tap(g.x, g.y); await app.waitForTimeout(500);
  if ((await chrome()) !== 'on') fail('a tap on the grip did not bring the rail and ✕');
  if ((await grip()).seen) fail('the grip stayed with the marks up');
  // An Escape the game keeps for itself (its pause) brings them too, and Focus stays.
  await app.keyboard.press('ArrowRight'); await chromeOff();
  await inside.evaluate(() => addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, once: true }));
  await app.keyboard.press('Escape'); await app.waitForTimeout(300);
  if (!(await focused()) || (await chrome()) !== 'on') fail('an Escape the game kept did not bring the rail and ✕');
  await app.keyboard.press('ArrowRight'); await app.waitForTimeout(100);
  if ((await chrome()) !== 'off') fail('the app\'s marks stayed over the game being played');
  await tap(mid[0], 20); await app.waitForTimeout(500);
  if (!(await focused()) || await headerShown()) fail('a tap in focus brought the app back');
  if ((await chrome()) !== 'on') fail('the marks did not come back at the game\'s top edge');
  // While they stand, they alone lie over the page, and the brake and the score are clear of each of them.
  const over = (await covering()).filter((c) => !c.mark);
  const marks = await marksOf(app), at = await inside.evaluate(() => Object.fromEntries([['brake', '#brake'], ['lap', '#hud b'], ['score', '#n']].map(([k, q]) => [k, document.querySelector(q).getBoundingClientRect().toJSON()])));
  if (over.length) fail(`${over.length} places are covered by more than the rail, ✕, the pause and the page's place: ${over.slice(0, 4).map((c) => c.at)}`);
  for (const [k, m] of Object.entries(marks)) { if (!m) fail(`no ${k} in focus`); for (const [c, r] of Object.entries(at)) if (hit(r, m)) fail(`the page's ${c} lies under the ${k}`); }
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f3-marks.png` });
  // A pull down from lower on the page is the game's; one from its top edge leads out (spec §1).
  await sweep([mid[0], mid[1] - 100], [mid[0], mid[1] + 250]);
  await app.waitForTimeout(500);
  if (!(await focused())) fail('a drag down on the game led out of focus');

  // 3d. The pause menu, as in a game (owner 12-23): the button at the top right by touch, and Escape. The game stands whole, frame and
  //     clock, hears no key, and goes on from there; Restart loads it from its start, still in Focus and still holding the keys.
  await inside.evaluate(() => { window.__frames = 0; (function loop() { window.__frames++; requestAnimationFrame(loop); })(); });
  const clock = () => inside.evaluate(() => [window.__frames, performance.now()]);
  await tap(mid[0], 20); await app.waitForTimeout(500);
  await app.getByRole('button', { name: 'Pause' }).tap();
  const menu = app.locator('.pause'), chosen = () => menu.locator('button[data-at]').textContent();
  await menu.waitFor({ timeout: 2000 }).catch(() => fail('the pause button did not open the menu'));
  await app.waitForTimeout(300);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/f3-pause.png` });
  const c0 = await clock(), k0 = (await inside.evaluate(() => window.__keys)).length; await app.waitForTimeout(800); const c1 = await clock();
  if (c0.join() !== c1.join()) fail(`the game went on under the menu: ${c0} then ${c1}`);
  await app.keyboard.press('ArrowDown'); if ((await chosen()) !== 'Restart') fail('↓ in the menu chose ' + (await chosen()));
  if ((await inside.evaluate(() => window.__keys)).length !== k0) fail('the game heard the menu\'s keys');
  await app.keyboard.press('Escape'); await menu.waitFor({ state: 'detached', timeout: 2000 }).catch(() => fail('Escape did not close the menu'));
  await app.waitForTimeout(300); const c2 = await clock();
  if (!(c2[0] > c1[0]) || c2[1] - c1[1] > 700) fail(`the game did not go on from where it stood: ${c1} then ${c2}`);
  await steers('after the menu');
  await app.keyboard.press('Escape'); await menu.waitFor({ timeout: 2000 }).catch(() => fail('Escape did not open the menu'));
  await app.goBack(); await menu.waitFor({ state: 'detached', timeout: 2000 }).catch(() => fail('the system\'s back did not close the menu'));
  if (!(await focused())) fail('back in the menu led out of Focus');
  await app.keyboard.press('Escape'); await menu.getByRole('button', { name: 'Restart' }).tap();
  await inside.waitForFunction(() => window.__same === undefined && window.__keys, null, { timeout: 8000 }).catch(() => fail('Restart did not load the game again'));
  await app.waitForTimeout(800);
  if (!(await focused()) || inFocus() !== 'pg_steer') fail('Restart led out of Focus');
  if ((await safeBox()) !== safe) fail(`started again the page is told ${await safeBox()}, not ${safe}`);
  await steers('started again');
  // The load that Restart began hears the finger anew.
  await inside.evaluate(() => { window.__heard = 0; for (const k of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'click']) addEventListener(k, () => { window.__heard++; }, { capture: true, passive: true }); });

  // 4. The close leads out, and the page goes back into its card and is told its box there again. The same drags are the app's now: up and
  //    down the Lounge, nothing sideways, and the game hears none of them.
  await chromeOff(); await reveal();
  await app.locator('.focus-exit').click();
  await isOut('the close', 'pg_steer');
  if ((await safeBox()) !== boxInCard) fail(`back in its card the page is told ${await safeBox()}, not ${boxInCard}`);
  // In again, the press is the way in as it was the first time, and no more the game's.
  const h2 = await heard();
  await press(...mid); await app.waitForTimeout(500);
  if ((await heard()) !== h2) fail(`the press that led in again reached the game (${(await heard()) - h2})`);
  await leaves();
  await isOut('Leave', 'pg_steer');
  const h1 = await heard();
  await sweep([mid[0], mid[1] + 200], [mid[0], mid[1] - 200]);
  // Asked at once: the work left goes from its card once another is reached.
  if ((await heard().catch(() => h1)) !== h1) fail('out of focus the game heard the drag that turned the reel');
  await app.waitForTimeout(700);
  if ((await cardOn()) === 'pg_steer') fail('out of focus an upward drag did not turn the reel');
  await sweep([mid[0], mid[1] - 200], [mid[0], mid[1] + 200]);
  await app.waitForTimeout(900);
  if ((await cardOn()) !== 'pg_steer') fail('out of focus a downward drag did not come back');
  // Sideways moves nothing in the Lounge (owner 12-23).
  await sweep([mid[0] + 120, mid[1]], [mid[0] - 120, mid[1]]);
  await app.waitForTimeout(900);
  if ((await cardOn()) !== 'pg_steer') fail('out of focus a sideways drag turned the reel');
  // On to the other work.
  for (let k = 0; k < 4 && (await cardOn()) !== 'pg_first'; k++) { await sweep([mid[0], mid[1] + 200], [mid[0], mid[1] - 200]); await app.waitForTimeout(700); }
  if (await focused() || (await cardOn()) !== 'pg_first') fail('turning the reel never came to the next work');
  await app.waitForTimeout(400);
  await app.locator(LIVE + '[data-drawn]').waitFor({ timeout: 5000 });
  // A finger that stays down a while after it broke through is still the press that led in, the first time in on this page.
  const next = await (await app.locator(LIVE).elementHandle()).contentFrame();
  await next.evaluate(() => { window.__clicks = 0; addEventListener('click', () => { window.__clicks++; }, true); });
  await press(...mid, '', 1200); await app.waitForTimeout(500);
  if (await next.evaluate(() => window.__clicks)) fail('the lift of a press held 1.2 s clicked the page it led into');
  // The card's next tap is its own again: that lift alone was kept from clicking.
  await tap(...mid); await app.waitForTimeout(300);
  if ((await next.evaluate(() => window.__clicks)) !== 1) fail('after a long press in, a tap in Focus does not click the page');
  await leaves();
  await isOut('Leave', 'pg_first');
  // The reel under Focus stands still: for a key pressed after a mouse led in from the card.
  await app.mouse.move(...mid); await app.mouse.down(); await app.waitForTimeout(1000); await app.mouse.up(); await app.waitForTimeout(500);
  if (!(await app.evaluate(() => document.activeElement?.tagName === 'IFRAME'))) fail('the page a mouse press led into does not hold the keys');
  await app.keyboard.press('ArrowDown'); await app.waitForTimeout(1200);
  if ((await cardOn()) !== 'pg_first' || (await app.locator(FOCUSED).count()) !== 1) fail('↓ in Focus turned the reel under it');
  await leaves();
  await isOut('Leave', 'pg_first');
  await touch('touchStart', mid[0] - 60, mid[1]); await app.waitForTimeout(1000);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', mid[0] - 60 + 20 * i, mid[1]); await app.waitForTimeout(16); }
  await touch('touchEnd'); await app.waitForTimeout(1200);
  // One that rested and then moved was turning all along (owner 12-23): it leads nowhere.
  if (await focused() || (await cardOn()) !== 'pg_first') fail(`a finger that rested and then moved led into Focus, or to ${await cardOn()}`);
  // Open on the work's rail is the slow press's button (spec §2: every gesture has one). The menu leads out too.
  await tap(...mid); await open.click({ timeout: 3000 });
  await app.waitForFunction(() => document.querySelector('.app').hasAttribute('data-focus'), null, { timeout: 2000 }).catch(() => fail('Open on the work\'s rail did not lead into Focus'));
  await app.waitForTimeout(500);
  await leaves();
  await isOut('Leave', 'pg_first');
  const enter = async () => { await press(...mid); await app.waitForTimeout(500); if (inFocus() !== 'pg_first') fail('Focus opened on ' + app.url()); };
  // Escape pressed in the page (the bridge hands it up) opens the menu, whose Leave leads out of focus and no further.
  await enter();
  const deep = await (await app.locator(FOCUSED).elementHandle()).contentFrame();
  await deep.locator('body').click({ position: { x: 200, y: 300 } });
  if (!(await app.evaluate(() => document.activeElement?.tagName === 'IFRAME'))) fail('the page did not take the keys (the test is wrong)');
  await leaves();
  await isOut('Leave, from Escape in the page', 'pg_first');
  if (await app.evaluate(() => document.activeElement?.tagName === 'IFRAME')) fail('out of Focus the page in its card still has the keys');
  // The system's back.
  await enter();
  await app.goBack();
  await isOut('the system\'s back', 'pg_first');
  // A pull down from the page's top edge leads out of focus (spec §1).
  await enter();
  await sweep([mid[0], 20], [mid[0], 420]);
  await isOut('a pull down from the top edge', 'pg_first');
  // The app turns in focus only by a sweep that begins on the screen's edge: to the previous work, and on again.
  await enter();
  const named = (id, how) => app.waitForFunction((id) => new URL(location.href).searchParams.get('p') === id, id, { timeout: 4000 }).catch(() => fail(`${how} did not go to ${id}: ${app.url()}`));
  await sweep([4, mid[1]], [270, mid[1]]); await named('pg_steer', 'a sweep from the left edge');
  await app.waitForTimeout(1000);
  await sweep([386, mid[1]], [120, mid[1]]); await named('pg_first', 'a sweep from the right edge');
  if (!(await focused())) fail('a turn led out of focus');
  // Entered by a link there is no reel under it: the way out is the grid, with that work in sight.
  await app.goto(BASE + '/?p=pg_first'); await app.locator(FOCUSED).waitFor({ timeout: 10000 }).catch(() => fail('a link did not open its work in Focus')); await app.waitForTimeout(900);
  await reveal(); await app.locator('.focus-exit').click(); await app.waitForTimeout(1200);
  const linked = await app.evaluate(() => ({ focus: document.querySelector('.app').hasAttribute('data-focus'), reel: Boolean(document.querySelector('.reel')), sight: [...document.querySelectorAll('.work .card[data-page="pg_first"]')].some((c) => { const r = c.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }) }));
  if (linked.focus || linked.reel || !linked.sight || !(await headerShown())) fail(`out of a link's work: ${JSON.stringify(linked)}`);
  await ctx.close();

  // 5. The marks fit on the simulated iPhone classes, in light and dark. The Lounge's page (the tallest rail: comments and a fork too): its card's
  //    rail below the header and on the screen. In focus, there and on the person's own page (signed in, by its link: Mine signed out is
  //    Locked.tsx, #664), the page has the whole screen, and the rail, ✕ and the page's place are on it, none over another.
  const seed = await browser.newContext();
  const sp = await seed.newPage(); await sp.goto(BASE + '/');
  await sp.evaluate(async () => { for (const [p, b] of [['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]]) await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1' }, body: JSON.stringify(b) }); });
  const signedIn = await seed.storageState(); await seed.close();
  for (const name of ['iPhone SE (3rd gen)', 'iPhone 14', 'iPhone 15 Pro Max']) for (const scheme of ['light', 'dark']) for (const tab of ['Mine', 'Lounge']) {
    const c = await browser.newContext({ ...devices[name], colorScheme: scheme, ...(tab === 'Mine' ? { storageState: signedIn } : {}) });
    await fixtures(c);
    const p = await c.newPage(), h = await hand(c, p), says = `${name} ${scheme} ${tab}: `;
    await p.goto(BASE + (tab === 'Mine' ? '/?p=pg_steer' : '/'));
    const shoot = (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/c-${name.replace(/\W+/g, '-')}-${scheme}-${tab}-${n}.png` });
    if (tab === 'Lounge') {
      await p.locator(GRID).waitFor({ timeout: 10000 }); await p.locator('.work .card').first().tap(); await p.waitForTimeout(600);
      await p.locator(LIVE + '[data-drawn]').waitFor({ timeout: 10000 });
      const { w, h: tall } = await p.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      await h.tap(w / 2, tall / 2);
      await p.locator('.rail').getByRole('button', { name: 'Open' }).waitFor({ timeout: 3000 }).catch(() => fail(says + 'a quick tap did not bring up the work\'s rail'));
      await p.waitForTimeout(900);
      const r = await p.evaluate(() => ({ rail: document.querySelector('.rail').getBoundingClientRect().toJSON(), place: document.querySelector('.place').getBoundingClientRect().toJSON(), close: document.querySelector('.focus-exit i').getBoundingClientRect().toJSON() }));
      if (hit(r.rail, r.place) || hit(r.place, r.close)) fail(`${says}the reel's marks lie over each other: ${JSON.stringify(r)}`);
      if (r.rail.top < 0 || r.rail.bottom > tall - 4 || r.rail.right > w || r.rail.left < 0) fail(`${says}the work's rail runs off the screen: ${JSON.stringify(r.rail)}`);
      await shoot('card');
      await p.keyboard.press('Escape');
      await h.press(w / 2, tall / 2, says);
    }
    await p.waitForFunction(() => document.querySelector('.focus-exit').hasAttribute('data-on'), null, { timeout: 10000 }).catch(() => fail(says + 'no Focus'));
    if (tab === 'Mine') await p.locator('.rail').getByRole('button', { name: /Lounge/ }).waitFor({ timeout: 5000 }).catch(() => fail(says + 'the page is not the person\'s own'));
    await p.waitForTimeout(600);
    if ((await h.chrome()) === 'off') await h.reveal();
    await shoot('focus');
    const m = await marksOf(p), f = await p.evaluate((q) => ({ page: document.querySelector(q).getBoundingClientRect().toJSON(), w: innerWidth, h: innerHeight }), FOCUSED);
    if (f.page.x !== 0 || f.page.y !== 0 || Math.round(f.page.width) !== f.w || Math.round(f.page.height) !== f.h) fail(`${says}in focus the page is ${JSON.stringify(f.page)}, not ${f.w}×${f.h}`);
    for (const [k, r] of Object.entries(m)) {
      if (!r) fail(`${says}no ${k} in focus`);
      if (r.left < 0 || r.top < 0 || r.right > f.w || r.bottom > f.h) fail(`${says}the ${k} is off the screen: ${JSON.stringify(r)}`);
      for (const [o, q] of Object.entries(m)) if (o > k && hit(r, q)) fail(`${says}the ${k} lies over the ${o}`);
    }
    await c.close();
  }
  console.log('focus e2e ok', JSON.stringify({ moves: m1 - m0 }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
