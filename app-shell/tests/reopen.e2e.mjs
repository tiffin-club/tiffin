// What opens and closes, taken up in the middle as a hurried thumb does, in a real browser with real touch on the real worker: opened, closed,
// opened again before it is gone, grabbed on its way and pressed five times running. There is one of it at any moment, and it never jumps.
//   vite build && node tests/reopen.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const t = await two(8814), { ana, sql } = t, p = ana.app, bad = [], holds = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) bad.push(m); };
try {
  await p.setViewportSize({ width: 390, height: 844 });
  const { id } = await ana.j('/api/pages', 'POST', { title: 'Harbour', subject: 'Harbour', color: '#22605a', html: work('Harbour', '#22605a', '#fff') });
  sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`);
  await p.goto(t.BASE + '/'); await p.locator('.work-counts [aria-label=Comments]').first().waitFor(); await p.waitForTimeout(1800);
  const cdp = await ana.ctx.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await touch('touchEnd'); };
  const mid = async (sel) => { const b = await p.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  /** Each frame till it is told to stop: how many of it are on the screen, and where the first stands. */
  const watch = (sel, axis) => p.evaluate(([sel, axis]) => { const l = window.__l = []; window.__on = true; (function f() {
    const on = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.top < innerHeight - 1 && r.right > 1 && r.left < innerWidth - 1);
    l.push([performance.now(), on.length, on.length ? Math.round(axis === 'x' ? on[0].left : on.at(-1).top) : null]); if (window.__on) requestAnimationFrame(f); })(); }, [sel, axis]);
  const seen = () => p.evaluate(() => { window.__on = false; return window.__l; });
  /** The furthest it went between two frames, in px for each 16 ms of them. */
  const leap = (l) => Math.max(0, ...l.slice(1).map((x, i) => (x[2] === null || l[i][2] === null ? 0 : Math.abs(x[2] - l[i][2]) / Math.max(1, (x[0] - l[i][0]) / 16.7))));

  const SURFACES = [
    { name: 'the drawer', sel: '.drawer', axis: 'x', size: 334, open: '.menu', shut: [375, 420], up: '.drawer[data-on]' },
    { name: 'the comments', sel: '.comments', axis: 'y', size: 608, open: '.work-counts [aria-label=Comments]', shut: [195, 60], up: '.comments:not([data-falls])' },
  ];
  for (const s of SURFACES) {
    const at = await mid(s.open); await tap(...at); await p.locator(s.up).waitFor(); await p.waitForTimeout(1000); const rest = await p.locator(s.sel).first().evaluate((e, x) => Math.round(e.getBoundingClientRect()[x]), s.axis === 'x' ? 'left' : 'top');
    // Closed, and opened again while it is on its way out.
    await watch(s.sel, s.axis); await tap(...s.shut); await p.waitForTimeout(130); await tap(...at); await p.waitForTimeout(1100); let l = await seen();
    const most = Math.max(...l.map((x) => x[1])), end = l.at(-1);
    holds(most === 1, `${s.name}, opened again on its way out: one of it at any moment (${most})`);
    holds(end[1] === 1 && Math.abs(end[2] - rest) <= 1, `${s.name}, opened again on its way out: it stands where it stood (${end[2]}, ${rest})`);
    holds(leap(l) < s.size * .2, `${s.name}, opened again on its way out: it goes on from where it is (${Math.round(leap(l))} px at most in a frame)`);
    await p.evaluate(() => document.activeElement?.blur?.()); if (!(await p.locator(s.up).count())) { await tap(...at); await p.waitForTimeout(1000); }
    // Closed while it is still coming.
    await tap(...s.shut); await p.waitForTimeout(1100); await watch(s.sel, s.axis); await tap(...at); await p.waitForTimeout(160); await tap(...s.shut); await p.waitForTimeout(1100); l = await seen();
    holds(leap(l) < s.size * .2 && l.at(-1)[1] === 0, `${s.name}, closed on its way in: it goes back from where it is and is gone (${Math.round(leap(l))} px at most in a frame)`);
    // Five presses in half a second: it is there or it is not, and the next press still answers.
    for (let i = 0; i < 5; i++) { await tap(...(i % 2 ? s.shut : at)); await p.waitForTimeout(100); } await p.waitForTimeout(1200);
    holds(await p.locator(s.up).count() === 1 && await p.locator('[data-falls]').count() === 0, `${s.name}, pressed five times running: it is open, and nothing of it is left over`);
    await tap(...s.shut); await p.waitForTimeout(1100); holds(await p.locator(s.up).count() === 0, `${s.name}: and closes`);
    // Grabbed on its way in, it stays under the finger, and let go it goes on.
    await tap(...at); await p.waitForTimeout(110); const on = s.axis === 'x' ? [60, 420] : [195, 800]; await touch('touchStart', ...on); await p.waitForTimeout(30); const pos = () => p.locator(s.sel).first().evaluate((e, x) => Math.round(e.getBoundingClientRect()[x]), s.axis === 'x' ? 'left' : 'top');
    const a = await pos(); await p.waitForTimeout(200); const b = await pos(); await ana.shot('grabbed-' + s.axis); await touch('touchEnd'); await p.waitForTimeout(1100);
    holds(Math.abs(a - b) <= 1 && Math.abs(a - rest) > 3, `${s.name}, touched on its way in: it stays where it is caught (${a}, ${b}; it rests at ${rest})`); holds(Math.abs(await pos() - rest) <= 1, `${s.name}: and let go, it goes on to its place`);
    await tap(...s.shut); await p.waitForTimeout(1100);
  }
  // The screens laid over all: shut and opened again at once, there is one, it goes on from what was left of it, and the next press answers.
  const lit = (sel) => p.evaluate((sel) => { const l = window.__l = []; window.__on = true; (function f() { const on = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width); l.push(Math.max(0, ...on.map((e) => +getComputedStyle(e).opacity))); if (window.__on) requestAnimationFrame(f); })(); }, sel);
  const once = async (name, sel, open, shut) => {
    const here = `${sel}:not([data-falls])`, n = () => p.locator(here).count(); await open(); await p.locator(here).waitFor(); await p.waitForTimeout(800);
    await shut(); await p.waitForTimeout(50); const goes = await p.locator(`${sel}[data-falls]`).count(); await lit(sel); await open(); await p.waitForTimeout(700); const l = await seen();
    holds(goes === 1 && await n() === 1 && await p.locator('[data-falls]').count() === 0 && await p.locator(here).evaluate((e) => getComputedStyle(e).opacity) === '1', `${name}: it goes as it came, and opened again on its way out it is there, one and whole (${goes})`);
    holds(Math.min(...l) > .02 && l.at(-1) === 1, `${name}, opened again on its way out: it never goes by way of nothing (${Math.min(...l).toFixed(2)} at the least)`);
    await shut(); await p.waitForTimeout(700); holds(await n() === 0 && await p.locator('[data-falls]').count() === 0, `${name}: and closes`);
  };
  const press = async (sel) => tap(...await mid(sel)), esc = () => p.keyboard.press('Escape');
  await once('what a work is', '.about', () => press('.work-more, .lead-more, .strip [aria-label^=More]'), esc);
  await once('the settings', '.pf', () => press('.header .end button:last-of-type'), () => press('.pf:not([data-falls]) .pf-head button'));
  // The sheets opened from those, as the comments are: one at any moment, on from where it is, and five presses running leave it answering.
  const sheet = async (name, sel, open, shut) => {
    const here = `${sel}:not([data-falls])`; await open(); await p.locator(here).waitFor(); await p.waitForTimeout(900); const box = await p.locator(here).boundingBox(), size = box.height;
    await watch(sel, 'y'); await shut(); await p.waitForTimeout(100); await open(); await p.waitForTimeout(1000); const l = await seen();
    holds(Math.max(...l.map((x) => x[1])) === 1 && l.every((x) => x[1]) && Math.abs(l.at(-1)[2] - box.y) <= 1, `${name}, opened again on its way out: one of it, never gone, and it stands where it stood`);
    holds(leap(l) < Math.max(60, size * .25), `${name}, opened again on its way out: it goes on from where it is (${Math.round(leap(l))} px at most in a frame, ${Math.round(size)} high)`);
    for (let i = 0; i < 5; i++) { await (i % 2 ? open() : shut()); await p.waitForTimeout(90); } await p.waitForTimeout(1000); holds(await p.locator(sel).count() === 0, `${name}, pressed five times running: it is closed, and nothing of it is left over`);
    await open(); await p.locator(here).waitFor(); await p.waitForTimeout(600); await shut(); await p.waitForTimeout(900); holds(await p.locator(sel).count() === 0, `${name}: and opens and closes again`);
  };
  await press('.header .end button:last-of-type'); await p.locator('.pf').waitFor(); await p.waitForTimeout(600);
  const perm = p.getByRole('button', { name: /^Permissions/ }); await perm.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); { const b = await perm.boundingBox(), at = [b.x + 60, b.y + b.height / 2]; await sheet('the permissions', '.may', () => tap(...at), () => tap(195, 120)); }
  await press('.pf:not([data-falls]) .pf-head button'); await p.waitForTimeout(600);
  await p.locator('.card').first().tap(); await p.locator('.view-acts').waitFor(); await p.waitForTimeout(1200); { const b = await p.locator('.view-acts').getByRole('button', { name: /Share/ }).boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await sheet('the share sheet', '.share', () => tap(...at), () => tap(195, 90)); }
  await ana.shot('end'); check(!bad.length, `${bad.length} did not hold`); check(!ana.errors.length, `no errors ${ana.errors}`); console.log('reopen: all ok');
} finally { await t.done(); }
