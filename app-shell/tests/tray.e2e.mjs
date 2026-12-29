/* Mine's filter drawn out of its button (tray.ts): what is seen at its moments, a press on the way, and less motion. */
import { check, two, until, work } from './two.mjs';
const t = await two(8893);
try {
  const { ana, BASE } = t; for (const [n, c] of [['Harbour', '#22605a'], ['Orchard', '#7a2d23'], ['Lamp', '#b98a2f']]) await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff') });
  const p = ana.app, shot = (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/tray-${n}.png` }), b = p.locator('.filter-button');
  await p.goto(BASE + '/'); await until(() => p.locator('.tabs').count(), 'the app'); await p.locator('.tabs button', { hasText: 'Mine' }).click(); await b.waitFor(); await p.waitForTimeout(1200);
  const glass = () => p.evaluate(() => { const r = document.querySelector('.finder-glass').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }), btn = await p.evaluate(() => { const r = document.querySelector('.filter-button').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const held = (ms) => p.evaluate((ms) => { for (const a of document.querySelector('.finder').getAnimations({ subtree: true })) if (a.effect.getTiming().duration === 520) { a.pause(); a.currentTime = ms; } }, ms), go = () => p.evaluate(() => { for (const a of document.querySelector('.finder').getAnimations({ subtree: true })) a.play(); });
  await p.evaluate(() => document.querySelector('.filter-button').click()); await p.waitForFunction(() => document.querySelector('.finder').getAnimations({ subtree: true }).length > 2);
  await held(0); const a = await glass(); check(a.every((v, i) => Math.abs(v - btn[i]) < 1), `it begins as the button ${a} ${btn}`); await held(110); const m = await glass(); await shot('110'); await held(200); await shot('200');
  await go(); await p.waitForTimeout(700); const z = await glass(); check(z[0] === 16 && z[2] === 358, `it stands as the tray ${z}`); check(m[2] > 70 && m[2] < 200 && m[3] < 70 && m[1] < btn[1] - 20, `on the way it has risen and widens, and is not tall yet ${m}`); await shot('stands');
  await p.locator('.tb button', { hasText: 'Size' }).click(); await p.waitForTimeout(400); await shot('size'); await p.locator('.tl', { hasText: 'Large' }).click(); check(await p.evaluate(() => !!document.querySelector('.tl[aria-pressed="true"]')), 'what is in it answers');
  await b.click(); await p.waitForTimeout(80); const w = (await glass())[2]; await b.click(); await p.waitForTimeout(30); const w2 = (await glass())[2]; check(w > 56 && Math.abs(w2 - w) < 220, `asked for again on the way it turns round there ${w} ${w2}`); await p.waitForTimeout(600); check((await glass())[2] === 358, 'and stands again');
  await b.click(); await p.waitForTimeout(400); check(await p.evaluate(() => getComputedStyle(document.querySelector('.finder')).visibility === 'hidden' && document.querySelector('.finder').inert), 'put away, it is gone');
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => document.querySelector('.filter-button').click()); await p.waitForTimeout(50); check((await glass())[2] === 358 && !(await p.locator('.finder[data-goes]').count()), 'less motion: it is there at once');
  check(!ana.errors.length, `no error in the app ${ana.errors}`);
} finally { await t.done(); }
