// A work grows from its card to the whole screen, and goes back, by the design's own timetable: where it stands and how round it is, held at each moment.
//   node tests/grow.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8875), { ana, sql } = t, who = [ana, t.ben].find((x) => x.app.viewportSize().width < 700), b = who.app;
const PLAY = [[100, [4.4, 37.8, 381.3, 740.7], 10.2], [170, [1.5, 13, 387, 808.6], 3.5], [300, [.1, 1.1, 389.8, 841.1], .3]], BACK = [[60, [7.6, 36.5, 374.9, 713], 5], [140, [19.4, 93.6, 351.3, 508.5], 12.9], [260, [23.6, 114.2, 342.7, 434.3], 15.8]], DIRECT = [[70, [13.9, 67, 362.3, 603.7], 9.2], [170, [3, 14.5, 384, 792.2], 2], [300, [.2, 1.2, 389.5, 839.7], .2]];
const card = [12, 104, 366, 560];
/** The design's frames were drawn over the whole height; the work now ends under the row of buttons (rowed.ts): the same share of the way at each moment, to and from there. */
let full = [0, 0, 390, 844], home = card; const way = (rows, of, a, z) => rows.map(([ms, at, r]) => { const e = of(at); return [ms, a().map((v, i) => v + (z()[i] - v) * e), r]; });
const PLAYED = () => way(PLAY, (at) => (at[3] - 560) / 284, () => card, () => full), BACKED = () => way(BACK, (at) => (390 - at[2]) / 48, () => full, () => home), DIRECTED = () => way(DIRECT, (at) => (at[2] - 342) / 48, () => home, () => full);
/** What of the work's frame is seen, on the screen, and its corner; with the frame's own box, which must fill it. */
const seen = () => b.evaluate(() => {
  const f = document.querySelector('.card-live[data-lent]'), strip = document.querySelector('.strip'), num = (e) => { const c = getComputedStyle(e), q = e.getBoundingClientRect(), k = q.width / (e.offsetWidth || 1), m = /^inset\(([^r)]*)(?:round ([\d.]+))?/.exec(c.clipPath); if (!m) return null; const [t = 0, r = t, bo = t, l = r] = m[1].trim().split(/\s+/).map((x) => parseFloat(x) * k); return { at: [q.x + l, q.y + t, q.width - l - r, q.height - t - bo], r: (parseFloat(m[2]) || 0) * k }; };
  const q = f.getBoundingClientRect(), s = num(strip) ?? num(f) ?? { at: [q.x, q.y, q.width, q.height], r: 0 };
  return { ...s, full: q.x <= s.at[0] + 1 && q.y <= s.at[1] + 1 && q.right >= s.at[0] + s.at[2] - 1 && q.bottom >= s.at[1] + s.at[3] - 1 };
});
/** Where the work itself lies: what is seen of it must not start or stop with a jump. */
const lies = () => b.evaluate(() => { const q = [...document.querySelectorAll('.card-live[data-lent], .strip .card-live[data-drawn]')].find((e) => getComputedStyle(e).visibility === 'visible').getBoundingClientRect(); return [q.x, q.y + (q.height - 0) / 2, q.width]; });
const smooth = (what, a, c) => check(near([a[0] + a[2] / 2, a[1]], [c[0] + c[2] / 2, c[1]], 2), `${what}: the work's middle at ${a.map((v) => v.toFixed(1))} and ${c.map((v) => v.toFixed(1))}`);
const hold = async (ms) => { await b.evaluate((ms) => window.__held.forEach((a) => { a.pause(); a.currentTime = ms; }), ms); await b.waitForTimeout(80); };
const go = async () => { await b.evaluate(() => { window.__held.forEach((a) => a.play()); window.__held = []; window.__hold = false; }); await b.waitForTimeout(900); };
const press = async (what) => { await b.evaluate(() => { window.__held = []; window.__hold = true; }); await b.locator(what).first().click(); await b.waitForTimeout(150); };
const near = (a, c, by) => a.every((v, i) => Math.abs(v - c[i]) <= by), say = (s) => `${s.at.map((v) => v.toFixed(1))} r${s.r.toFixed(1)}`;
/** The design's numbers were read off frames drawn, up to one late. */
const table = async (name, rows) => { for (const [ms, at, r] of rows) { let s, ok = false; for (const late of [0, 2, 4, 6, 8, 10, 12, 14, 16]) { await hold(ms - late); s = await seen(); ok = near(s.at, at, 3) && Math.abs(s.r - r) <= 1 && s.full; if (ok) break; } await who.shot(`${name}-${ms}`); check(ok, `${name} at ${ms} ms: ${say(s)}, the design's ${at.map((v) => +v.toFixed(1))} r${+r.toFixed(1)}`); } };
/** Straight to the whole screen from the grid, and straight back into it. */
const direct = async (button, name, rows) => {
  const was = await lies(); await press(button); await hold(0); smooth(`${name}, out`, was, await lies()); await table(name, rows); await go();
  await press('.focus-exit'); await table(`${name}, home`, BACKED()); await hold(379.9); const last = await lies(); await go(); check(await b.evaluate(() => !document.querySelector('.reel')), 'one press of Back and it is the grid'); smooth(`${name}, home`, last, await lies());
};
try {
  for (const [n, c] of [['Harbour', '#23605a'], ['Meadow', '#8f5a3a']]) { const id = (await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff') })).id; sql(`UPDATE pages SET lounge_at = ${Date.now() + (n === 'Harbour' ? 1000 : 0)}, link_gen = 1 WHERE id = '${id}'`); }
  await b.addInitScript(() => { window.__held = []; const A = Element.prototype.animate; Element.prototype.animate = function (k, o) { const a = A.call(this, k, o); if (window.__hold) { a.pause(); window.__held.push(a); } return a; }; });
  await (await ana.ctx.newCDPSession(b)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 44, topMax: 44 } });
  await b.goto(t.BASE + '/'); await until(() => b.evaluate(() => document.querySelector('.work .card-live[data-drawn]')), 'it plays in the grid'); await b.waitForTimeout(1200);
  const grid = await b.evaluate(() => { const q = document.querySelector('.strip .work .slot'), r = q.getBoundingClientRect(); return { at: [r.x, r.y, r.width, r.height], r: parseFloat(getComputedStyle(q).borderRadius) }; }); home = grid.at;
  const before = await lies(); await press('.work .card'); await hold(0); smooth('opened', before, await lies()); await table('open', [70, 170, 340].map((ms) => { const e = 1 - (1 - ms / 380) ** 4; return [ms, grid.at.map((v, i) => v + (card[i] - v) * e), grid.r + (28 - grid.r) * e]; })); await go();
  await press('.view-play'); check(await b.evaluate(() => document.querySelectorAll('.view-play, .view-acts').length) === 2, 'the old buttons fade'); await hold(100); check(await b.evaluate(() => { const o = +getComputedStyle(document.querySelector('.view-play').parentElement).opacity; return o > .1 && o < .3; }), 'nearly gone at 100 ms'); { const row = await b.evaluate(() => { const a = document.querySelector('.app'), p = document.createElement('i'); p.style.cssText = 'position:absolute;height:var(--row)'; a.append(p); const h = p.offsetHeight; p.remove(); return h; }); check(row === 104, `the row over it, ${row} high`); full = [0, row, 390, 844 - row]; } await table('play', PLAYED());
  await hold(100); check(await b.evaluate(() => +getComputedStyle(document.querySelector('.focus-pause')).opacity < .05 && +getComputedStyle(document.querySelector('.focus-exit')).opacity === 1), 'the new buttons are not there yet at 100 ms, and Back is'); await go(); check(await b.evaluate(() => +getComputedStyle(document.querySelector('.focus-pause')).opacity) === 1, 'and are, after');
  const k = (ms) => { const u = ms / 380; return (1 - (1 + 9 * u) * Math.exp(-9 * u)) / (1 - 10 * Math.exp(-9)); };
  await press('.focus-exit'); await table('back', [60, 140, 260].map((ms) => [ms, full.map((v, i) => v + (card[i] - v) * k(ms)), 28 * k(ms)])); await go();
  await press('.view-back'); await hold(379.9); const last = await lies(); await table('home', [70, 170, 300].map((ms) => [ms, card.map((v, i) => v + (grid.at[i] - v) * k(ms)), 28 + (grid.r - 28) * k(ms)])); await go(); smooth('home', last, await lies());
  check(await b.evaluate(() => !document.querySelector('.reel')), 'and the grid is all there is');
  await direct('.lead-play', 'the first, played from the grid', DIRECTED());
  check(!who.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${who.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await who.shot('failed'); await t.done(); process.exit(1); }
