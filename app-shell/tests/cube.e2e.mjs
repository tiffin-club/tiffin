/* The Lounge and Mine turn as one box (cube.ts): the angle and the light at four moments, a press on the way back, and less motion. */
import { check, two, until, work } from './two.mjs';
const t = await two(8891);
try {
  const { ana, sql, BASE } = t; for (const [n, c] of [['Harbour', '#22605a'], ['Orchard', '#7a2d23']]) { const { id } = await ana.j('/api/pages', 'POST', { title: n, subject: n, color: c, html: work(n, c, '#fff') }); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${id}'`); }
  const p = ana.app; await p.goto(BASE + '/'); await until(() => p.locator('.tabs').count(), 'the app'); await p.waitForTimeout(1500);
  const press = (n) => p.evaluate((n) => [...document.querySelectorAll('.tabs button')].find((b) => b.textContent.trim() === n).click(), n);
  const held = async (ms) => { await p.waitForFunction(() => document.querySelector('.cube').getAnimations({ subtree: true }).length > 2); return p.evaluate((ms) => { const c = document.querySelector('.cube'); for (const a of c.getAnimations({ subtree: true })) if (a.effect.getTiming().duration === 560) { a.pause(); a.currentTime = ms; } const m = new DOMMatrix(getComputedStyle(c).transform); return { deg: -Math.round(Math.atan2(m.m31, m.m11) * 1800 / Math.PI) / 10, dark: [...c.children].filter((e) => e.classList.contains('face')).map((e) => +getComputedStyle(e, '::after').opacity) }; }, ms); };
  const shot = (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/cube-${n}.png` });
  /** Every frame from a press: how far the box has turned, and where the Lounge's face stands (its height, and its left). */
  const from = async (n) => { const seen = await p.evaluate((n) => new Promise((done) => { const c = document.querySelector('.cube'), l = c.querySelector('.face[data-face="lounge"]'), m = c.querySelector('.face[data-face="profile"]'), out = [], t0 = performance.now(); [...document.querySelectorAll('.tabs button')].find((b) => b.textContent.trim() === n).click();
    const f = () => { const t = getComputedStyle(c).transform, d = t === 'none' ? null : new DOMMatrix(t), a = (n === 'Mine' ? l : m).getBoundingClientRect(); out.push({ ms: Math.round(performance.now() - t0), deg: d && Math.abs(Math.atan2(d.m31, d.m11) * 180 / Math.PI), h: a.height, x: a.left, rides: c.querySelectorAll('.face > .header .mark').length, own: getComputedStyle(document.querySelector('.header:not([data-rides]) > .mark')).opacity }); if (performance.now() - t0 < 900) requestAnimationFrame(f); else done(out); }; requestAnimationFrame(f); }), n);
    const gone = (s) => (n === 'Mine' ? s.deg : 90 - s.deg), first = seen.findIndex((s) => s.deg !== null && gone(s) > .5), H = p.viewportSize().height;
    console.log(n, JSON.stringify(seen.slice(0, 8)));
    check(seen.slice(0, Math.max(1, first)).every((s) => Math.abs(s.h - H) < 9 && Math.abs(s.x) < 4), `${n}: until it turns, the face that goes stands as it stood`);
    check(first >= 0 && first <= 3, `${n}: it turns from the press, on frame ${first + 1} (${seen[first]?.ms} ms)`);
    check(seen.filter((s) => s.deg !== null).every((s) => s.rides === 2 && s.own === '0'), `${n}: the mark goes round on each face, and not twice`);
    const end = seen.at(-1); check(end.deg === null && end.rides === 0 && end.own === '1', `${n}: and stands still again after`); };
  await from('Mine'); await from('Lounge');
  await press('Mine');
  for (const [ms, deg] of [[60, 16.6], [130, 44.9]]) { const a = await held(ms); console.log(ms, JSON.stringify(a)); check(Math.abs(Math.abs(a.deg) - deg) < 1.5, `${ms} ms: turned ${deg}`); check(Math.abs(a.dark[0] - .4 * Math.abs(a.deg) / 90) < .02, 'and as dark as that'); await shot(ms); }
  await p.evaluate(() => { for (const a of document.querySelector('.cube').getAnimations({ subtree: true })) a.play(); });
  await until(() => p.evaluate(() => !document.querySelector('.cube').hasAttribute('data-turning') && getComputedStyle(document.querySelector('.cube')).transform === 'none'), 'Mine lies flat'); await shot('mine');
  await press('Lounge'); await p.waitForFunction(() => document.querySelector('.cube').getAnimations().length); await p.waitForTimeout(100);
  await p.evaluate(() => { window.seen = []; const f = () => { const c = document.querySelector('.cube'), m = getComputedStyle(c).transform; if (m !== 'none') { const d = new DOMMatrix(m); window.seen.push(Math.atan2(d.m31, d.m11) * 180 / Math.PI); } if (window.seen.length < 60) requestAnimationFrame(f); }; f(); });
  await press('Mine'); await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => window.seen), jump = Math.max(...seen.slice(1).map((x, i) => Math.abs(x - seen[i]))); check(seen.length > 4 && jump < 40, `pressed back on the way it goes on from there (${jump.toFixed(1)})`);
  check(await p.evaluate(() => document.querySelector('.face[data-face="profile"]').hasAttribute('data-on')), 'and Mine is on');
  await p.emulateMedia({ reducedMotion: 'reduce' }); await press('Lounge'); await p.waitForTimeout(120);
  check(await p.evaluate(() => getComputedStyle(document.querySelector('.cube')).transform === 'none' && document.querySelector('.face[data-face="lounge"]').hasAttribute('data-on')), 'less motion: it is there at once');
  check(!ana.errors.length, `no error in the app ${ana.errors}`);
} finally { await t.done(); }
