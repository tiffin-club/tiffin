// Back over a work that has the whole screen: one place, whole and in sight at rest, small, turning and in the work's hands, and one press leaves.
//   node tests/back.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8871), { ana, sql } = t, who = [ana, t.ben].find((x) => x.app.viewportSize().width < 700);
try {
  const make = async (title, color) => (await ana.j('/api/pages', 'POST', { title, subject: title, color, html: work(title, color, '#fff') })).id, now = Date.now();
  const ids = [await make('Harbour', '#c22a1e'), await make('Meadow', '#2f5a3a')]; ids.forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`));
  const b = who.app, c = await b.context().newCDPSession(b), touch = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const is = () => b.evaluate(() => {
    const e = document.querySelector('.focus-exit'), r = e.getBoundingClientRect(), a = document.querySelector('.app'), i = getComputedStyle(e.querySelector('i'));
    const pts = [[r.x + 2, r.y + 2], [r.right - 2, r.y + 2], [r.x + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [r.x + r.width / 2, r.y + r.height / 2]];
    return { at: [r.x, r.y, r.width, r.height].map(Math.round).join(), seen: Number(getComputedStyle(e).opacity) * Number(i.opacity), hits: pts.every(([x, y]) => e.contains(document.elementFromPoint(x, y))), full: a.hasAttribute('data-reel') && !a.hasAttribute('data-view'), small: a.hasAttribute('data-small'), hand: a.hasAttribute('data-focus') };
  });
  const stands = async (what) => { const s = await is(); check(s.full && s.at === '16,12,48,48' && s.seen === 1 && s.hits, `${what}: whole, in its place, and pressed anywhere on it ${JSON.stringify(s)}`); await who.shot(what.replace(/\W+/g, '-')); return s; };
  const left = async (what) => { const t0 = Date.now(); await b.touchscreen.tap(40, 36); await until(async () => !(await is()).full, what, 2000); const s = await is(); check(!s.hand, `${what}, by one press, in ${Date.now() - t0} ms`); await b.waitForTimeout(900); };
  await b.goto(t.BASE + '/'); await b.locator(`.work .card[data-page="${ids[0]}"]`).first().click(); await b.locator('.view-play').waitFor(); await b.waitForTimeout(1500);
  await b.locator('.view-play').click(); await b.waitForTimeout(700); await stands('as it opens');
  await b.waitForTimeout(3400); check((await stands('the rest drawn down')).small, 'the rest are small'); await left('out of the whole screen');
  await b.locator('.view-play').click(); await b.waitForTimeout(800);
  await touch('touchStart', [[195, 600]]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [[195, 600 - i * 25]]); await b.waitForTimeout(30); } await b.waitForTimeout(400); await stands('as it turns'); for (let i = 5; i >= 0; i--) { await touch('touchMove', [[195, 600 - i * 25]]); await b.waitForTimeout(30); } await touch('touchEnd', []); await b.waitForTimeout(900);
  await b.locator('.focus-hand').click(); await b.waitForTimeout(3800); check((await stands('in its hands')).hand, 'it is in the hands'); await left('out of its hands and the whole screen');
  await b.locator('.view-play').click(); await b.waitForTimeout(800); check((await is()).full, 'and in again');
  check(!who.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${who.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await who.shot('failed'); await t.done(); process.exit(1); }
