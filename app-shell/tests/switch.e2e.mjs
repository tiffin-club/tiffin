// The curtain's island in a real browser: build the app, run the worker (wrangler dev), sign in, publish pages into four
// tiffins, open the curtain on Mine and roll the island's reel with a finger (real CDP touch).
//   npm run e2e:switch          (SHOTS=<dir> keeps the frames; LOOKS=dark,light)
// Holds what the unit tests cannot: the pill is the island's width and centred, a tap swells it to a capsule of the same
// width (never the screen's), a roll stops on a row and Mine turns to that tiffin, and a tap outside shrinks it back.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8798, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
const SHOTS = process.env.SHOTS;
const LOOKS = (process.env.LOOKS ?? 'dark,light').split(',');
const W = 390, H = 844, ISLAND = 126;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fails = [];
// The app's marks step back after 2.5 s (App.tsx CALM_AFTER): a touch on the app brings them back before a hidden button is pressed.
const wake = async (app) => { await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await app.waitForTimeout(220); };
const fail = (m) => { fails.push(m); console.log('FAIL ' + m); };
const SUBJECTS = ['자연 페이지', 'AI 반도체 공급망', 'F1 2026', '리스본'];

const browser = await chromium.launch();
try {
  await up();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const seed = await browser.newContext();
  const sp = await seed.newPage();
  await sp.goto(BASE + '/');
  const html = readFileSync(new URL('./fixtures/pages/first.html', import.meta.url), 'utf8');
  const made = await sp.evaluate(async ({ subjects, html }) => {
    const j = async (p, m = 'GET', b) => { const r = await fetch(p, { method: m, headers: { 'x-tiffin': '1' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => null); };
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const out = [];
    for (const s of subjects) out.push(await j('/api/pages', 'POST', { title: s, html, subject: s }));
    return out;
  }, { subjects: SUBJECTS, html });
  if (!made.every((m) => m?.id)) throw new Error('publish: ' + JSON.stringify(made));
  const state = await seed.storageState();
  await seed.close();

  for (const look of LOOKS) {
    const tag = `${W}x${H}-${look}`;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, storageState: state, colorScheme: look });
    await ctx.addInitScript((l) => { localStorage.setItem('tiffin.opens', 'mine'); localStorage.setItem('tiffin.look', l); }, look);
    const app = await ctx.newPage();
    await app.goto(BASE + '/');
    await app.waitForTimeout(2500);
    await wake(app);
    await app.locator('button[aria-label="Talk to your tiffin agent"]').click();
    await app.waitForTimeout(1200);
    const shot = (name) => SHOTS ? app.screenshot({ path: `${SHOTS}/${tag}-${name}.png` }) : undefined;
    await shot('0-pill');
    const pill = (await app.locator('.curtain-top .scope').count()) ? await app.locator('.curtain-top .scope').boundingBox() : null;
    if (!pill) { fail(`${tag}: no tiffin at the curtain's top`); await ctx.close(); continue; }
    const mid = pill.x + pill.width / 2;
    if (Math.abs(pill.width - ISLAND) > 2) fail(`${tag}: the pill is ${pill.width.toFixed(0)}px wide, not the island's ${ISLAND}`);
    if (Math.abs(mid - W / 2) > 1.5) fail(`${tag}: the pill's middle is at ${mid.toFixed(1)}, not the screen's ${W / 2}`);
    const before = await app.locator('.curtain-top .scope').getAttribute('aria-label');
    await app.locator('.curtain-top .scope').click();
    await app.waitForTimeout(500);
    await shot('1-capsule');
    const cap = (await app.locator('.island-reel').count()) ? await app.locator('.island-reel').boundingBox() : null;
    if (!cap) { fail(`${tag}: a tap on the pill opened no capsule`); await ctx.close(); continue; }
    if (Math.abs(cap.width - ISLAND) > 2) fail(`${tag}: the capsule is ${cap.width.toFixed(0)}px wide, not the island's ${ISLAND}`);
    if (cap.y < pill.y - 1) fail(`${tag}: the capsule grows up, above the pill`);
    if (cap.height < 3 * 32 || cap.height > 3 * 48) fail(`${tag}: the capsule is ${cap.height.toFixed(0)}px tall, not about three rows`);
    // A finger rolls the reel up one row and lets go.
    const cdp = await ctx.newCDPSession(app);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const x = cap.x + cap.width / 2, y0 = cap.y + cap.height * .75, y1 = cap.y + cap.height * .4;
    await touch('touchStart', x, y0);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', x, y0 + (y1 - y0) * i / 8); await app.waitForTimeout(20); }
    await shot('2-rolling');
    await touch('touchEnd');
    await app.waitForTimeout(900);
    await shot('3-rested');
    const after = await app.locator('.curtain-top .scope').getAttribute('aria-label');
    if (after === before) fail(`${tag}: the roll rested and Mine still shows ${before}`);
    const onMine = await app.evaluate(() => document.querySelector('.face[data-on] .pages iframe[aria-hidden="false"]')?.title ?? document.querySelector('.face[data-on] .gallery')?.textContent ?? '');
    // A tap outside shrinks it back to the pill.
    await app.mouse.click(W - 40, 210);
    await app.waitForTimeout(500);
    await shot('4-shrunk');
    if (await app.locator('.island-reel').count()) fail(`${tag}: a tap outside left the capsule open`);
    console.log(`${tag}: pill ${pill.width.toFixed(0)}px at ${mid.toFixed(1)}, capsule ${cap.width.toFixed(0)}x${cap.height.toFixed(0)}, ${before} -> ${after} (${onMine.slice(0, 40)})`);
    await ctx.close();
  }
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
console.log(fails.length ? `SWITCH: FAIL (${fails.length})` : 'SWITCH: PASS');
process.exit(fails.length ? 1 : 0);
