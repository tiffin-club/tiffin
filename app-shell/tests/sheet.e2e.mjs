// The comments sheet goes down with the finger and closes on Vaul's numbers (docs/INTERACTION_SPEC.md §3), in a real browser
// with real touch (CDP): a short slow drag comes back, a drag past a quarter of its height closes it, a drag on its list
// scrolls the list while it is not at its top, and the × closes it too.   node tests/sheet.e2e.mjs   (SHOTS=<dir>)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8806, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const items = Array.from({ length: 30 }, (_, i) => ({ id: 'c' + i, name: 'reader' + i, picture: '', text: 'A line about the tide, number ' + i, at: Date.now() - i * 60000, likes: 30 - i, liked: false, disliked: false, hearted: false, mine: false, maker: false, reported: false, replies: [] }));
const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: [{ id: 'one', title: 'First', tiffin: 'Fixtures', color: '#12202B', likes: 0, comments: 30 }] } }));
  await ctx.route(new RegExp('^' + BASE + '/play/one(\\?.*)?$'), (r) => r.fulfill({ body: '<!doctype html><body style="margin:0;background:#1d3a2a;height:100vh"></body>', headers: { 'content-type': 'text/html; charset=utf-8' } }));
  await ctx.route(BASE + '/api/comments*', (r) => r.fulfill({ json: { count: 30, owner: false, items } }));
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const ON = '.face[data-on] ';
  await app.getByRole('tab', { name: 'Lounge' }).click();
  await app.locator(ON + 'iframe[title="First"]').waitFor();
  await app.waitForTimeout(4000);
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x, from, to, steps, gap) => { await touch('touchStart', x, from); for (let i = 1; i <= steps; i++) { await touch('touchMove', x, from + ((to - from) * i) / steps); await app.waitForTimeout(gap); } await touch('touchEnd'); };
  const open = async () => {
    await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await app.locator(ON + '.rail [aria-label="Comments"]').click();
    await app.locator('.comments .c-row').first().waitFor();
    await app.waitForTimeout(500);
  };
  const shown = () => app.locator('.comments').count();
  const top = async () => Math.round((await app.locator('.comments').boundingBox()).y);

  // 1. A short slow drag on the head follows the finger 1:1, then comes back.
  await open();
  const rest = await top();
  await touch('touchStart', 195, rest + 30);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', 195, rest + 30 + i * 10); await app.waitForTimeout(40); }
  const mid = await top();
  if (Math.abs(mid - (rest + 80 - 6)) > 8 && Math.abs(mid - (rest + 80)) > 8) fail(`the sheet stood ${mid - rest} px down under a finger 80 px down`);
  if (process.env.SHOTS) await app.screenshot({ path: `${process.env.SHOTS}/sheet-1-mid-drag.png` });
  await app.waitForTimeout(200);
  await touch('touchEnd');
  await app.waitForTimeout(700);
  if (!(await shown()) || Math.abs((await top()) - rest) > 1) fail('a short slow drag did not bring the sheet back');

  // 2. On the list, scrolled down, a downward drag scrolls the list and the sheet stays.
  await app.evaluate(() => { document.querySelector('.c-list').scrollTop = 400; });
  await app.waitForTimeout(300);
  await drag(195, rest + 300, rest + 450, 8, 30);
  await app.waitForTimeout(700);
  if (!(await shown()) || Math.abs((await top()) - rest) > 1) fail('a drag on a scrolled list moved the sheet');
  if ((await app.evaluate(() => document.querySelector('.c-list').scrollTop)) >= 400) fail('the drag did not scroll the list');

  // 3. Past a quarter of its height, slowly: it closes.
  await app.evaluate(() => { document.querySelector('.c-list').scrollTop = 0; });
  await app.waitForTimeout(300);
  const h = Math.round((await app.locator('.comments').boundingBox()).height);
  await drag(195, rest + 30, rest + 30 + Math.round(h * 0.3), 12, 40);
  await app.waitForTimeout(800);
  if (await shown()) fail('a drag past a quarter of the sheet did not close it');

  // 4. A quick flick of 60 px closes it too; the × closes it.
  await open();
  await drag(195, rest + 30, rest + 90, 3, 16);
  await app.waitForTimeout(800);
  if (await shown()) fail('a flick down did not close the sheet');
  await open();
  await app.locator('.comments .c-x').click();
  await app.waitForTimeout(400);
  if (await shown()) fail('the × did not close the sheet');
  console.log('sheet e2e ok', JSON.stringify({ rest, mid, h }));
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
