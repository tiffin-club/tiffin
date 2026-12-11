// Mine's two floors in a real browser (owner 12-11, spatial grammar): the gallery, a page opened from a card as a reader, and the
// fold back. Builds nothing: run `npm run build` first. Drives the worker (wrangler dev) with Playwright, on an iPhone-sized touch screen.
//   node tests/gallery.e2e.mjs        (SHOTS=<dir> keeps the screenshots and a video of the run)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8798, BASE = `http://localhost:${PORT}`, ROOT = new URL('..', import.meta.url).pathname, SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
execSync('npx wrangler d1 migrations apply DB --local', { cwd: ROOT, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fail = (m) => { throw new Error(m); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const SANDBOX = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " + BASE + "; connect-src blob: data:; frame-ancestors " + BASE;
const FIXTURES = ['first', 'ridge', 'pour'];
// Six pages in one tiffin (so the gallery scrolls), and the Lounge with one of its own: told apart by title.
const MINE = Array.from({ length: 6 }, (_, i) => ({ id: `m${i + 1}`, title: `Mine page ${i + 1}`, tiffin: 'Fixtures', color: ['#36414F', '#5B3A29', '#2F4F3E', '#4A3F6B', '#6B2F3A', '#3B5A6B'][i], likes: 0 }));
const LOUNGE = [{ id: 'l1', title: 'Lounge page 1', tiffin: 'Shared', color: '#222', likes: 0 }];

const browser = await chromium.launch();
try {
  await up();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, ...(SHOTS ? { recordVideo: { dir: SHOTS, size: { width: 390, height: 844 } } } : {}) });
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: new URL(r.request().url()).searchParams.get('tab') === 'lounge' ? LOUNGE : MINE } }));
  await ctx.route(new RegExp('^' + BASE + '/play/(m\\d|l\\d)(\\?.*)?$'), async (r) => {
    const id = new URL(r.request().url()).pathname.slice(6);
    if (r.request().headers()['sec-fetch-dest'] === 'document') return r.fulfill({ status: 302, headers: { location: BASE + '/' } });
    const base = readFileSync(new URL(`./fixtures/pages/${FIXTURES[(Number(id.slice(1)) - 1) % 3]}.html`, import.meta.url), 'utf8');
    const html = base.replace('<head>', `<head><script>${BRIDGE}</script>`).replace(/<h1>[^<]*<\/h1>/, `<h1>${id}</h1>`);
    return r.fulfill({ body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': SANDBOX } });
  });
  const app = await ctx.newPage();
  await app.goto(BASE + '/');
  const cdp = await ctx.newCDPSession(app);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (from, to, steps = 8, hold = false) => {
    await touch('touchStart', ...from);
    for (let i = 1; i <= steps; i++) { await touch('touchMove', from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await app.waitForTimeout(16); }
    if (!hold) await touch('touchEnd');
  };
  const shot = async (n) => { if (SHOTS) await app.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const on = (sel) => app.locator('.face[data-on] ' + sel);
  const reader = () => app.evaluate(() => { const r = document.querySelector('.face[data-on] .reader'); return r ? { open: r.hasAttribute('data-open'), vis: getComputedStyle(r).visibility } : null; });
  const tab = () => app.evaluate(() => document.querySelector('.tabs').dataset.tab);

  // 1. Mine opens on the gallery: its cards, one per page, and the reader is not open.
  await on('.gallery .card').first().waitFor();
  if ((await on('.gallery .card').count()) !== 6) fail('the gallery has not one card for each page');
  if ((await reader())?.open) fail('Mine opened on a page, not on the gallery');
  await app.waitForTimeout(1200);
  await shot('1-gallery');

  // 2. A card scrolled into view first, then tapped: the page opens as a reader, full screen, on that page.
  await on('.gallery').evaluate((g) => { g.scrollTop = 120; });
  const scrolled = await on('.gallery').evaluate((g) => g.scrollTop);
  const card = await on('.gallery .card').nth(3).boundingBox();
  await app.touchscreen.tap(card.x + card.width / 2, card.y + card.height / 2);
  await app.waitForFunction(() => document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'));
  await app.waitForTimeout(600);
  if ((await on('.reader .info .title').textContent()) !== 'Mine page 4') fail('the card did not open its own page');
  const full = await on('.reader').boundingBox();
  if (Math.abs(full.width - 390) > 1 || Math.abs(full.height - 844) > 1) fail('the reader is not full screen: ' + JSON.stringify(full));
  await shot('2-reader');

  // 3. In the reader a sideways drag folds it back into the gallery: it never goes to the Lounge. Held half way first, it is shrunk and rounded.
  await drag([300, 420], [120, 430], 6, true);
  await app.waitForTimeout(200);
  const mid = await on('.reader').evaluate((r) => ({ t: r.style.transform, radius: parseFloat(r.style.borderRadius), pulling: r.hasAttribute('data-pulling') }));
  if (!mid.pulling || !/scale\(0\.\d+\)/.test(mid.t) || !(mid.radius > 4)) fail('the reader does not shrink and round under the finger: ' + JSON.stringify(mid));
  await shot('3-pulling');
  await touch('touchEnd');
  await app.waitForFunction(() => !document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'));
  await app.waitForTimeout(500);
  await shot('4-back-in-gallery');
  if ((await tab()) !== 'mine') fail('a sideways drag in the reader left Mine for ' + (await tab()));
  if ((await reader()).vis !== 'hidden') fail('the reader did not fold away');
  if ((await on('.gallery').evaluate((g) => g.scrollTop)) !== scrolled) fail('the gallery did not stand where it was');
  if (await on('.gallery').isHidden()) fail('the gallery is not there');

  // 4. A drag to the right from the left edge does the same; so does a drag down from the first page; a drag down from a later page turns back instead.
  const c0 = await on('.gallery .card').first().boundingBox();
  await on('.gallery').evaluate((g) => { g.scrollTop = 0; });
  const first = await on('.gallery .card').first().boundingBox();
  await app.touchscreen.tap(first.x + first.width / 2, first.y + first.height / 2);
  await app.waitForFunction(() => document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'));
  await app.waitForTimeout(500);
  await drag([4, 400], [260, 410]);
  await app.waitForFunction(() => !document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'), null, { timeout: 3000 }).catch(() => fail('a drag from the left edge did not fold the reader back'));
  await app.waitForTimeout(500);
  await app.touchscreen.tap(first.x + first.width / 2, first.y + first.height / 2);
  await app.waitForFunction(() => document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'));
  await app.waitForTimeout(500);
  await drag([200, 200], [205, 520]);
  await app.waitForFunction(() => !document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'), null, { timeout: 3000 }).catch(() => fail('a drag down from the first page did not fold the reader back'));
  await app.waitForTimeout(500);
  if ((await tab()) !== 'mine') fail('a drag down left Mine');
  // Open the second page: a drag down brings the first back, and the reader stays open.
  await on('.gallery .card').nth(1).scrollIntoViewIfNeeded();
  const second = await on('.gallery .card').nth(1).boundingBox();
  await app.touchscreen.tap(second.x + second.width / 2, second.y + second.height / 2);
  await app.waitForFunction(() => document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'));
  await app.waitForTimeout(500);
  await drag([200, 200], [205, 560]);
  await app.waitForTimeout(700);
  if (!(await reader()).open) fail('a drag down from a later page folded the reader back instead of turning to the page behind');
  if ((await on('.reader .info .title').textContent()) !== 'Mine page 1') fail('a drag down from the second page did not bring the first back');

  // 5. A short drag springs back, the reader stays open, and a quick short flick closes it.
  await drag([300, 420], [260, 424]);
  await app.waitForTimeout(600);
  if (!(await reader()).open) fail('a short drag folded the reader back');
  if ((await tab()) !== 'mine') fail('a short drag left Mine');
  await drag([300, 420], [220, 424], 2);
  await app.waitForFunction(() => !document.querySelector('.face[data-on] .reader')?.hasAttribute('data-open'), null, { timeout: 3000 }).catch(() => fail('a quick flick did not fold the reader back'));
  await app.waitForTimeout(500);

  // 6. On the gallery a sideways sweep goes along the line: to the Lounge, from the first tiffin. A vertical one scrolls the gallery.
  await drag([200, 600], [200, 300]);
  await app.waitForTimeout(400);
  if ((await on('.gallery').evaluate((g) => g.scrollTop)) <= 0) fail('a vertical sweep did not scroll the gallery');
  if ((await tab()) !== 'mine') fail('a vertical sweep left Mine');
  await drag([120, 500], [330, 505], 10);
  await app.waitForFunction(() => document.querySelector('.tabs')?.dataset.tab === 'lounge', null, { timeout: 4000 }).catch(() => fail('a sideways sweep on the gallery did not go along the line to the Lounge'));
  await app.waitForTimeout(700);
  await shot('5-lounge');
  if (!(await app.locator('.face[data-on] iframe[title="Lounge page 1"]').count())) fail('the Lounge is not showing its page');

  // 7. Back on Mine by the capsule: the gallery, not a page.
  await app.getByRole('tab', { name: 'Mine' }).click();
  await app.waitForTimeout(700);
  if ((await reader())?.open) fail('Mine came back on a page, not on the gallery');
  console.log('gallery e2e ok');
  await ctx.close();
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
