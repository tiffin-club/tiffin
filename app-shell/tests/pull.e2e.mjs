// A list pulled down (web/src/pull.ts), by a finger in a real browser on the real worker: the Lounge and Mine go down under it and are
// asked for again past the hold, not before; what came meanwhile is there; what does not come leaves what stands; and the same by a press.
//   vite build && node tests/pull.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8884), { ana } = t, p = ana.app, shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/pull-${n}.png` }); };
const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
/** A finger down at y0 that goes `far` in steps of a frame, and stays. */
const drag = async (far, y0 = 240) => { await touch('touchStart', 190, y0); for (let d = 0; d <= far; d += 8) { await touch('touchMove', 190, y0 + d); await p.waitForTimeout(12); } await p.waitForTimeout(260); };
const add = async (title, color) => (await ana.j('/api/pages', 'POST', { title, subject: title, color, html: work(title, color, '#fff') })).id;
const at = (l) => p.evaluate((l) => { const e = document.querySelector(l), m = new DOMMatrix(getComputedStyle(e).transform), o = getComputedStyle(e.closest('.face').querySelector('.pull')); return { y: Math.round(m.f), mark: Number(o.opacity), busy: e.ariaBusy === 'true', veils: e.querySelectorAll('.renew').length, over: Boolean(document.querySelector('.view, .reel, .about')) }; }, l);
let asked = 0; p.on('request', (r) => { if (/\/api\/feed\?tab=lounge/.test(r.url())) asked++; });
try {
  for (const [n, c] of [['Harbour', '#22605a'], ['Orchard', '#7a2d23'], ['Night train', '#23405a']]) { const id = await add(n, c); t.sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`); }
  const L = '.strip', M = '.mshelves';
  await p.goto(t.BASE + '/'); await until(() => p.evaluate(() => document.querySelector('.work .card')), 'the Lounge'); await p.waitForTimeout(2500);
  await shot('0-rest'); asked = 0;
  // Not far enough: it goes back, and nothing is asked.
  await drag(90); let s = await at(L); check(s.y > 25 && s.y < 72 && s.mark > 0, `a little down, the list goes with it and the umbrella begins ${JSON.stringify(s)}`); await shot('1-little');
  await touch('touchEnd'); await until(async () => (await at(L)).y === 0, 'it goes back'); await p.waitForTimeout(500); s = await at(L); check(s.y === 0 && !s.mark && !asked && !s.over, `let go before the hold it lies as before, and nothing opened ${JSON.stringify(s)}`);
  // Far enough.
  await drag(260); await until(async () => (await at(L)).y >= 72, 'down where the finger is'); s = await at(L); check(s.y >= 72 && s.mark === 1, `further, the umbrella is open ${JSON.stringify(s)}`); await shot('2-open');
  // Its canopy is there to be seen, not its handle alone: light over the dark ground.
  { const u = await p.evaluate(() => { const r = [...document.querySelectorAll('.pull .rib-out')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.getBoundingClientRect()).filter((r) => r.width); return r.length ? [Math.min(...r.map((x) => x.left)), Math.max(...r.map((x) => x.right)), Math.min(...r.map((x) => x.top)), Math.max(...r.map((x) => x.bottom))] : null; }); check(u && u[1] - u[0] > 24 && u[1] - u[0] < 60 && u[3] - u[2] < 50, `the umbrella has its canopy ${u}`); }
  await touch('touchEnd'); await p.waitForTimeout(230); s = await at(L); check(s.busy && s.veils > 0, `let go, the pictures lie under glass ${JSON.stringify(s)}`); await shot('3-glass');
  await p.waitForTimeout(330); await shot('4-light'); await until(async () => !(await at(L)).busy, 'it is done'); s = await at(L); check(s.y === 0 && !s.veils && asked === 1 && !s.over, `asked for once, and nothing is left of it ${JSON.stringify([s, asked])}`); await shot('5-done');
  // Aside, or from further down the list, it is no pull.
  await touch('touchStart', 60, 300); for (let d = 0; d < 200; d += 10) { await touch('touchMove', 60 + d, 300 + d / 4); await p.waitForTimeout(8); } s = await at(L); check(s.y === 0, 'aside it is no pull'); await touch('touchEnd'); await p.waitForTimeout(500);
  // Mine: what came since is there; what cannot be read leaves what stands.
  await p.locator('.tabs button', { hasText: 'Mine' }).click(); await until(() => p.locator('.pile-front').count(), 'Mine'); await p.waitForTimeout(1200);
  const names = () => p.evaluate(() => [...document.querySelectorAll('.mshelves .pile-name b, .mshelves .old')].map((e) => e.textContent || e.querySelector('[aria-label]')?.ariaLabel)), n0 = (await names()).length;
  await add('Lighthouse', '#6a4a7a'); check((await names()).length === n0, 'a work put up elsewhere is not there yet');
  await p.evaluate(() => { window.__bare = 0; const go = () => { const m = document.querySelector('.mshelves'); if (m.ariaBusy === 'true' && [...m.querySelectorAll('.pile-front')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.top < innerHeight - 40 && !e.querySelector('.renew'); })) window.__bare++; requestAnimationFrame(go); }; go(); });
  await drag(260); await shot('6-mine'); await touch('touchEnd'); await p.waitForTimeout(260); await shot('7-mine-glass'); await until(async () => !(await at(M)).busy, 'Mine is in'); check((await names()).some((x) => x?.includes('Lighthouse')), `it is, pulled ${JSON.stringify(await names())}`); check(await p.evaluate(() => window.__bare) === 0, 'and no picture stood bare meanwhile, the new one neither'); await shot('8-mine-done');
  const n1 = (await names()).length; await p.route(/\/api\/(feed|mine)/, (r) => r.abort()); await drag(260); await touch('touchEnd'); await until(async () => !(await at(M)).busy, 'it ends', 20000);
  check((await names()).length === n1, 'with no way to the server, what stands stays'); check(await p.locator('.notice').textContent().then((x) => /did not load/.test(x), () => false), 'and it says so'); await shot('9-off'); await p.unroute(/\/api\/(feed|mine)/);
  // The same with no finger: the place one is on, pressed again.
  await p.locator('.tabs button', { hasText: 'Lounge' }).click(); await p.waitForTimeout(900); asked = 0; await p.locator('.tabs button', { hasText: 'Lounge' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); check((await at(L)).busy, 'by a key'); await until(async () => !(await at(L)).busy, 'done'); check(asked === 1, 'asked for once');
  await p.evaluate(() => document.querySelector('.strip').scrollTo(0, 300)); await p.waitForTimeout(400); const y0 = await p.evaluate(() => document.querySelector('.strip').scrollTop); await p.locator('.tabs button', { hasText: 'Lounge' }).click(); await p.waitForTimeout(900);
  check(y0 > 8 && await p.evaluate(() => document.querySelector('.strip').scrollTop) === 0 && asked === 1, `from further down it goes to the top alone (${y0})`);
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForTimeout(200); await p.locator('.tabs button', { hasText: 'Lounge' }).click(); await p.waitForTimeout(200); check(await p.evaluate(() => [...document.querySelectorAll('.renew > u')].every((u) => getComputedStyle(u).display === 'none')) && (await at(L)).veils > 0, 'with less motion no light goes over it');
  await p.emulateMedia({ reducedMotion: 'no-preference' }); await p.evaluate(() => localStorage.setItem('tiffin.look', 'light')); await p.reload(); await until(() => p.evaluate(() => document.querySelector('.work .card')), 'light'); await p.waitForTimeout(2500); await drag(260); await shot('10-light-open'); await touch('touchEnd'); await p.waitForTimeout(260); await shot('11-light-glass');
  check(!ana.errors.length, `no error in the app ${ana.errors}`);
} finally { await t.done(); }
