// The six turns in a real browser: build the app, run the worker (wrangler dev), sign in, publish three pages into one
// tiffin and turn them with a finger (real CDP touch), a key and a wheel, for each turn and for less motion.
//   npm run e2e:turning          (SHOTS=<dir> keeps a frame strip per turn; SIZES=390x844,... the viewports)
// Holds what the unit tests cannot: the page under the finger follows it, a release goes on or back, a key and a wheel
// play the same turn, only the page on stage and its neighbours are loaded and at most two show while a turn plays,
// and Turn over still turns the page after each turn and keeps its back across a reload.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8797, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
const SHOTS = process.env.SHOTS;
const SIZES = (process.env.SIZES ?? '390x844').split(',').map((s) => s.split('x').map(Number));
const TURNS = (process.env.TURNS ?? 'push,paper,cube,fade,still').split(',');
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fails = [];
// The app's marks step back after 2.5 s (App.tsx CALM_AFTER): a touch on the app brings them back before a hidden button is pressed.
const wake = async (app) => { await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await app.waitForTimeout(220); };
const fail = (m) => { fails.push(m); console.log('FAIL ' + m); };
const PAGES = [['first', 'Low tide, first light'], ['pour', 'The pour'], ['ridge', 'Over the ridge']];

const browser = await chromium.launch();
try {
  await up();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  // One person, signed in, with three pages in one tiffin.
  const seed = await browser.newContext();
  const sp = await seed.newPage();
  await sp.goto(BASE + '/');
  const made = await sp.evaluate(async (pages) => {
    const j = async (p, m = 'GET', b) => { const r = await fetch(p, { method: m, headers: { 'x-tiffin': '1' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => null); };
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const out = [];
    for (const [title, html] of pages) out.push(await j('/api/pages', 'POST', { title, html, subject: 'Tides' }));
    return out;
  }, PAGES.map(([id, title]) => [title, readFileSync(new URL(`./fixtures/pages/${id}.html`, import.meta.url), 'utf8')]));
  if (!made.every((m) => m?.id)) throw new Error('publish: ' + JSON.stringify(made));
  const state = await seed.storageState();
  await seed.close();

  for (const [w, h] of SIZES) for (const turn of TURNS) {
    const tag = `${w}x${h}-${turn}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, storageState: state, reducedMotion: turn === 'still' ? 'reduce' : 'no-preference', colorScheme: 'dark' });
    await ctx.addInitScript((t) => { localStorage.setItem('tiffin.turn', t === 'still' ? 'cube' : t); localStorage.setItem('tiffin.opens', 'mine'); }, turn);
    const app = await ctx.newPage();
    await app.goto(BASE + '/');
    const ON = '.face[data-on] ';
    // Mine opens on its gallery; the first card opens the pages full screen.
    await app.waitForTimeout(2500);
    const card = app.locator(ON + '[aria-label^="Page 1"], ' + ON + '.gallery button').first();
    if (await card.count()) await card.click().catch(() => undefined);
    await app.waitForTimeout(1500);
    const title = () => app.evaluate(() => document.querySelector('.face[data-on] .pages iframe[aria-hidden="false"]')?.title ?? '');
    const census = () => app.evaluate(() => {
      const fr = [...document.querySelectorAll('.face[data-on] .pages iframe')];
      const st = document.querySelector('.face[data-on] .pages').getBoundingClientRect();
      const shown = fr.filter((f) => { const c = getComputedStyle(f), r = f.getBoundingClientRect(); return c.visibility !== 'hidden' && +c.opacity > .01 && r.bottom > st.top + 1 && r.top < st.bottom - 1 && !/^polygon\([^,]*\)$/.test(c.clipPath); });
      return { n: fr.length, ids: fr.map((f) => f.title), shown: shown.map((f) => f.title), turn: document.querySelector('.face[data-on] .pages')?.dataset.turn };
    });
    const start = await title();
    if (!start) { fail(`${tag}: no page on stage`); if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-nostage.png` }); await ctx.close(); continue; }
    const c0 = await census();
    if (c0.turn !== (turn === 'still' ? 'fade' : turn)) fail(`${tag}: the stage plays ${c0.turn}`);
    if (c0.n > 3 || new Set(c0.ids).size !== c0.ids.length) fail(`${tag}: ${c0.n} frames loaded (${c0.ids})`);
    // A page that turned to its back by itself is brought to its front first: up and down on a back only turn it over (Pages.tsx backNow).
    const over = app.locator(ON + '.rail [aria-label="Turn over"]');
    if (await over.count() && (await over.getAttribute('aria-pressed')) === 'true') { await wake(app); await over.click(); await app.waitForTimeout(500); }
    const fr = await app.locator(ON + '.pages').boundingBox();
    const cdp = await ctx.newCDPSession(app);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const x = fr.x + fr.width * .3, y0 = fr.y + fr.height * .8, y1 = fr.y + fr.height * .45;
    // 1. The finger holds the page part way: the turn stands where the finger is.
    await touch('touchStart', x, y0);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', x, y0 + (y1 - y0) * i / 10); await app.waitForTimeout(24); }
    await app.waitForTimeout(200);
    const held = await census();
    if (held.shown.length > 2) fail(`${tag}: ${held.shown.length} pages show while held (${held.shown})`);
    if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-0-held.png` });
    await touch('touchEnd');
    // 2. Let go past the fifth of the stage: it goes on to the next. Frames of the settling are kept.
    for (const [k, ms] of [[1, 40], [2, 90], [3, 150], [4, 500]]) { await app.waitForTimeout(ms === 500 ? 300 : 50); if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-${k}-release.png` }); }
    const second = await title();
    if (second === start) fail(`${tag}: a release past a fifth did not turn the page`);
    // 3. A key turns back, a wheel turns on: the same turn plays; mid-turn at most two pages show.
    await app.keyboard.press('ArrowUp');
    await app.waitForTimeout(120);
    const mid = await census();
    if (mid.shown.length > 2) fail(`${tag}: ${mid.shown.length} pages show mid-turn (${mid.shown})`);
    if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-5-key-mid.png` });
    await app.waitForTimeout(600);
    if ((await title()) !== start) fail(`${tag}: ArrowUp did not turn back`);
    await app.mouse.move(fr.x + fr.width / 2, fr.y + fr.height / 2);
    for (let i = 0; i < 12; i++) { await app.mouse.wheel(0, 30); await app.waitForTimeout(16); }
    await app.waitForTimeout(700);
    if ((await title()) !== second) fail(`${tag}: a wheel did not turn one page on (${await title()})`);
    const rest = await census();
    // Paper keeps the next leaf lying flat under the page on stage (fold.ts), covered by it: that is how a corner lifted shows it.
    if (rest.shown.length > (turn === 'paper' ? 2 : 1)) fail(`${tag}: at rest ${rest.shown.length} pages show (${rest.shown})`);
    if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-6-wheel.png` });
    // 4. Turn over still turns the page on stage, and its back is kept across a reload.
    const turnBtn = app.locator(ON + '.rail [aria-label="Turn over"]');
    if (await turnBtn.count()) {
      await wake(app); await turnBtn.click(); await app.waitForTimeout(900);
      const back = await app.evaluate(() => sessionStorage.getItem('tiffin.back'));
      if (!back) fail(`${tag}: Turn over did not leave the page on its back`);
      if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-7-back.png` });
      await app.reload(); await app.waitForTimeout(3000);
      const card2 = app.locator(ON + '[aria-label^="Page 1"], ' + ON + '.gallery button').first();
      if (await card2.count()) await card2.click().catch(() => undefined);
      await app.waitForTimeout(1500);
      const pressed = await app.locator(ON + '.rail [aria-label="Turn over"]').getAttribute('aria-pressed').catch(() => null);
      if (pressed !== 'true') fail(`${tag}: after a reload the page is not on its back (${pressed})`);
    } else fail(`${tag}: Turn over is not offered`);
    console.log(`${tag}: ${start} → ${second}; held shows ${held.shown.length}, mid ${mid.shown.length}, rest ${rest.shown.length}`);
    await ctx.close();
  }
  // 5. The setting: the row of six tiles; a tap plays at once, and the account keeps it for a device that never chose.
  for (const [w, h] of SIZES) {
    const tag = `${w}x${h}-setting`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, storageState: state, colorScheme: 'dark' });
    const app = await ctx.newPage();
    await app.goto(BASE + '/'); await app.waitForTimeout(2500);
    await wake(app); await app.locator('button[aria-label="You"]').click(); await app.waitForTimeout(900);
    await app.locator('.pf-set').click(); await app.waitForTimeout(300);
    await app.locator('.pf-row', { hasText: /Page turn|넘김/ }).click(); await app.waitForTimeout(600);
    const names = app.locator('.turn-names [role="radio"]');
    if ((await names.count()) !== 4) fail(`${tag}: ${await names.count()} names`);
    if (SHOTS) await app.screenshot({ path: `${SHOTS}/${tag}-0-turn-page.png` });
    const pick = SIZES.length > 1 && w > 400 ? 'paper' : 'cube';
    await app.locator(`.turn-names [data-turn="${pick}"]`).click(); await app.waitForTimeout(400);
    if ((await app.locator(`.turn-names [data-turn="${pick}"]`).getAttribute('aria-checked')) !== 'true') fail(`${tag}: the name tapped is not checked`);
    await app.locator('.pf-head button[aria-label="Back"]').click(); await app.waitForTimeout(500);
    for (let i = 0; i < 2; i++) { await app.locator('.pf-head button[aria-label="Back"]').click(); await app.waitForTimeout(500); }
    const now = await app.evaluate(() => document.querySelector('.face[data-on] .pages')?.dataset.turn);
    if (now !== pick) fail(`${tag}: after the tap the pages turn by ${now}`);
    await ctx.close();
    const other = await browser.newContext({ viewport: { width: w, height: h }, storageState: { cookies: state.cookies, origins: [] } });
    const op = await other.newPage(); await op.goto(BASE + '/'); await op.waitForTimeout(3000);
    const there = await op.evaluate(() => [localStorage.getItem('tiffin.turn'), document.querySelector('.face[data-on] .pages')?.dataset.turn]);
    if (there[0] !== pick || there[1] !== pick) fail(`${tag}: another device signed in shows ${there}`);
    await other.close();
    console.log(`${tag}: picked ${pick}, another device shows ${there}`);
  }
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
console.log(fails.length ? `TURNING: FAIL (${fails.length})` : 'TURNING: PASS');
process.exit(fails.length ? 1 : 0);
