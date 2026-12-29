// A list pulled down (web/src/pull.ts) where nothing stands in it yet, in Mine laid out in boards, and by a slow finger.
//   vite build && node tests/pull-first.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8887), { ana, sql } = t, p = ana.app, shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/first-${n}.png` }); };
const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const drag = async (far, by = 8, y0 = 300) => { await touch('touchStart', 190, y0); for (let d = 0; d <= far; d += by) { await touch('touchMove', 190, y0 + d); await p.waitForTimeout(by < 8 ? 4 : 12); } await p.waitForTimeout(400); };
const down = (l) => p.evaluate((l) => Math.round(new DOMMatrix(getComputedStyle(document.querySelector(l)).transform).f), l), busy = () => p.evaluate(() => Boolean(document.querySelector('.face [aria-busy="true"]')));
const tab = (n) => p.locator('.tabs button', { hasText: n }).click(), off = /\/api\/(feed|mine)/;
try {
  for (const [n, c] of [['Harbour', '#22605a'], ['Orchard', '#7a2d23'], ['Night train', '#23405a'], ['Lighthouse', '#6a4a7a']]) { const id = (await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff') })).id; sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`); }
  // Nothing came at first.
  await p.route(off, (r) => r.abort()); await p.goto(t.BASE + '/'); await until(() => p.locator('.notice').count(), 'it says so', 30000); await until(() => p.locator('.tabs').count(), 'the app'); await p.waitForTimeout(1500); await tab('Mine'); await p.waitForTimeout(1200);
  check(!(await p.locator('.mshelves').count()), 'Mine has nothing in it'); await p.unroute(off); await drag(260); check(await down('.covers') >= 72, 'it goes down all the same'); await shot('1-none'); await touch('touchEnd');
  await until(() => p.locator('.pile-front').count(), 'pulled, the works are there'); check(true, 'pulled, the works are there'); await until(async () => !(await busy()), 'done'); await shot('2-came');
  await p.route(off, (r) => r.abort()); await p.evaluate(async () => { localStorage.clear(); sessionStorage.clear(); for (const k of await caches.keys()) await caches.delete(k); }); await p.reload(); await until(() => p.locator('.tabs').count(), 'the app'); await p.waitForTimeout(3000); check(!(await p.locator('.work .card').count()), `the Lounge has nothing in it ${await p.locator('.work').count()}`); await p.unroute(off); await drag(260); await touch('touchEnd');
  await until(() => p.locator('.work .card').count(), 'the Lounge is there, pulled'); check(true, 'and the same in the Lounge'); await until(async () => !(await busy()), 'done'); await p.waitForTimeout(800);
  // A slow finger, a pixel or two at a time; one that trembles only opens what it is on.
  await drag(250, 2); check(await down('.strip') >= 72, `a slow finger takes it down as well (${await down('.strip')})`); await touch('touchEnd'); await until(async () => !(await busy()) && !(await down('.strip')), 'done');
  await touch('touchStart', 190, 300); await touch('touchMove', 190, 301); await touch('touchMove', 191, 303); await touch('touchEnd'); await until(() => p.locator('.reel, .view').count(), 'a finger that trembles opens the work'); check(!(await busy()), 'a finger that trembles opens the work, and asks for nothing');
  // Grouped, Mine is boards that page sideways.
  sql("INSERT INTO mine_groups (person_id, track_id, name, pos, at) SELECT person_id, id, CASE WHEN rowid % 2 THEN 'Sea' ELSE 'Land' END, rowid % 2, 0 FROM tracks WHERE id IN (SELECT track_id FROM pages)");
  await p.goto(t.BASE + '/'); await until(() => p.locator('.tabs').count(), 'the app'); await p.waitForTimeout(1500); await tab('Mine'); await until(() => p.locator('.mtile').count(), 'boards'); await p.waitForTimeout(1200);
  await drag(260); check(await down('.mshelves') >= 72, 'boards go down'); await touch('touchEnd'); await until(async () => (await p.locator('.mtile > .renew').count()) > 0, 'glass');
  const fits = await p.evaluate(() => [...document.querySelectorAll('.mtile > .renew')].map((e) => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return Math.abs(a.width - b.width) < 3 && Math.abs(a.height - b.height) < 3; })); await shot('3-boards');
  check(fits.length && fits.every(Boolean), `each tile under its own glass (${fits.length})`); await until(async () => !(await busy()), 'done'); await p.waitForTimeout(500);
  await touch('touchStart', 330, 400); for (let d = 0; d <= 240; d += 8) { await touch('touchMove', 330 - d, 400 + d / 10); await p.waitForTimeout(12); } check(!(await down('.mshelves')), 'a sweep aside is not a pull'); await touch('touchEnd'); await p.waitForTimeout(400); check(!(await busy()), 'and asks for nothing');
} finally { await t.done(); }
