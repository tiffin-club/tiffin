// The button to an AI draws out into the field they write in and goes back into it (web/src/grows.ts): pulled as it is pressed, its right end where it was, never more than one glass.
//   vite build && node tests/draw.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8898), { ana, ben, sql, BASE } = t, p = ana.app; p.setDefaultTimeout(8000);
try {
  for (const [n, c] of [['Harbour', '#22605a'], ['Lamp', '#b98a2f']]) { const { id } = await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff') }); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`); }
  const shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  // Where the glass is, read off its line, and how many of them are seen.
  const look = () => p.evaluate(() => { const line = document.querySelector('.say-draws > svg:last-of-type path'), d = line?.getBoundingClientRect(), /* How thick it is in its left half: a drop rises at the right end. */ ys = line ? Array.from({ length: 240 }, (_, i) => line.getPointAtLength(line.getTotalLength() * i / 240)).filter((q) => q.x < d.left + d.width / 2).map((q) => q.y) : [], n = [...document.querySelectorAll('.focus-say:not([data-grows]), .tk-bar:not([data-draws]), .say-draws')].filter((e) => e.matches('.say-draws') || (e.getBoundingClientRect().width && getComputedStyle(e).opacity !== '0')).length; return { x: d && Math.round(d.left), r: d && Math.round(d.right), h: d && Math.round(Math.max(...ys) - Math.min(...ys)), n }; });
  await p.goto(BASE + '/'); await until(() => p.locator('.card').count(), 'the Lounge'); await p.waitForTimeout(1200); await p.locator('.card').first().click(); await p.locator('.focus-say').waitFor(); await p.waitForTimeout(1500);
  const b = await p.locator('.focus-say').boundingBox(), right = Math.round(b.x + b.width), at = [b.x + b.width / 2, b.y + b.height / 2]; await shot('0');
  await p.clock.install(); await p.clock.pauseAt(Date.now() + 1000);
  await p.mouse.move(...at); await p.mouse.down(); await p.clock.runFor(170); let g = await look(); await shot('170'); check(g.n === 1 && Math.abs(b.x - g.x - 15.6) <= 2 && Math.abs(g.r - right) <= 1, `pressed, it is pulled to the left: ${JSON.stringify(g)}`);
  await p.mouse.up(); await until(() => p.locator('.tk-bar').count(), 'the field'); await p.clock.runFor(110); g = await look(); await shot('290'); check(g.n === 1 && g.x < b.x - 60 && g.h < b.height && Math.abs(g.r - right) <= 4, `let go, its left end runs ahead, thin: ${JSON.stringify(g)}`);
  await p.clock.runFor(700); g = await look(); await shot('860'); check(g.n === 1 && g.x === undefined && Number(await p.locator('.tk-bar > *').first().evaluate((e) => getComputedStyle(e).opacity)) === 1, `and it is the field: ${JSON.stringify(g)}`);
  await p.locator('.tk-back').click(); await p.clock.runFor(120); g = await look(); await shot('back'); check(g.n === 1 && g.x > 16 && g.x < b.x, `Back, and it goes into the button: ${JSON.stringify(g)}`);
  await p.clock.runFor(800); g = await look(); check(g.n === 1 && g.x === undefined && await p.locator('.focus-say').isVisible(), 'which is itself again'); await shot('end');
  // A finger that goes off it: the button is let go of, and nothing opens.
  await p.mouse.down(); await p.clock.runFor(100); await p.mouse.move(at[0], at[1] - 60); await p.clock.runFor(600); await p.mouse.up(); await p.clock.runFor(300); g = await look(); check(g.x === undefined && !(await p.locator('.tk').count()), 'pulled and left, it goes back');
  // Its shadow is the field's as it leaves it, and the button's as it comes to it.
  const dark = () => p.evaluate(() => Number(document.querySelector('.say-draws svg path')?.style.opacity ?? -1)), drawn = async () => { await until(() => p.locator('.tk-bar').count(), 'the field'); await p.clock.runFor(900); };
  await p.locator('.focus-say').click(); await drawn(); await p.locator('.tk-back').click(); await p.clock.runFor(20); const d0 = await dark(); await p.clock.runFor(400); const d1 = await dark(); check(d0 > .25 && d1 < .15, `going, its shadow goes from the field's to the button's: ${d0} ${d1}`);
  await p.clock.runFor(140); const seen = []; for (let i = 0; i < 8; i++) { await p.clock.runFor(16); seen.push(await p.evaluate(() => (document.querySelector('.say-draws') ? 1 : +getComputedStyle(document.querySelector('.focus-say')).opacity))); } check(Math.min(...seen) === 1, `the button is there as the glass goes, with no blink: ${seen}`);
  // A finger that goes to the left draws it out, and let go of there it opens.
  await p.clock.runFor(500); await p.mouse.move(...at); await p.mouse.down(); await p.clock.runFor(60); await p.mouse.move(at[0] - 40, at[1], { steps: 4 }); g = await look(); check(g.n === 1 && Math.abs(b.x - g.x - 37) <= 2 && Math.abs(g.r - right) <= 1 && !(await p.locator('.tk').count()), `drawn out by the finger: ${JSON.stringify(g)}`);
  await p.mouse.move(at[0] - 150, at[1], { steps: 6 }); await p.clock.runFor(400); g = await look(); await shot('tug'); check(g.n === 1 && g.x < 40 && await p.locator('[data-melts]').count() === 1, `and into what stands beside it, once it reaches that: ${JSON.stringify(g)}`);
  await p.mouse.up(); await until(() => p.locator('.tk-bar').count(), 'the field'); await p.clock.runFor(16); const g1 = await look(); check(Math.abs(b.x - 85 - g1.x) < 30, `it goes on from there: ${g1.x}`);
  // Closed on the way there, it turns back from where it is.
  await p.clock.runFor(80); g = await look(); await p.keyboard.press('Escape'); await p.clock.runFor(16); const g2 = await look(); check(g2.x === undefined || Math.abs(g2.x - g.x) < 40, `closed half way, it turns back from there: ${g.x} ${g2.x}`); await p.clock.runFor(1200); g = await look(); check(g.n === 1 && g.x === undefined && !(await p.locator('.tk').count()), 'and is the button again');
  check(!ana.errors?.length, 'no error in the app'); await t.done();
} catch (e) { console.error(e); await p.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/failed.png` }); await t.done(); process.exit(1); }
