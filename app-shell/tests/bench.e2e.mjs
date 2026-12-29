// Mine on a wide window, in a real browser on the real worker: one work lies on the bench, what is rested on in the shelf lies there next, and
// from it a work is played, changed and gone back in (web/src/Bench.tsx).
//   vite build && node tests/bench.e2e.mjs        (SHOTS=<dir> to keep screenshots; LOOK=light)
import { benchOf } from '../web/src/bench.ts';
import { check, two, until } from './two.mjs';

const { ben, connect, front, sql, done } = await two(8893);
const NAMES = ['The long wall', 'Harbour', 'Two lamps', 'Orrery', 'Salt road', 'Paper boats', 'Night post', 'Glasshouse', 'Low tide', 'The bell room'];
const art = (name, i, k = 0) => { const h = (i * 47 + k * 28) % 360; return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title></head><body style="margin:0;height:100vh;overflow:hidden;background:linear-gradient(hsl(${h} 46% 72%),hsl(${h + 40} 40% 34%) 58%,hsl(${h + 60} 38% 16%))"><svg viewBox="0 0 390 844" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"><circle cx="${110 + (i * 53) % 190}" cy="${220 + k * 60}" r="${38 + i * 4}" fill="hsl(${h + 20} 80% 86%)"/><path d="M0 520 Q100 ${430 - i * 9} 200 510 T390 480V844H0z" fill="hsl(${h + 50} 38% 26%)"/><path d="M0 620 Q140 ${560 + i * 6} 240 640 T390 600V844H0z" fill="hsl(${h + 70} 42% 14%)"/></svg><h1 style="position:absolute;left:28px;top:60px;margin:0;font:600 30px Georgia;color:#fff">${name}</h1></body></html>`; };
try {
  const { app, j, shot } = ben, look = process.env.LOOK === 'light' ? 'light' : 'dark';
  await ben.ctx.addInitScript((l) => { try { localStorage.setItem('tiffin.look', l); } catch { /* a sandboxed page has none */ } }, look);
  const ids = [];
  for (const [i, t] of NAMES.entries()) { const html = art(t, i), r = await j('/api/pages', 'POST', { title: t, subject: t, color: '#1F4B5A', html, ...await front(html) }); ids.push(r.id ?? r.page?.id); }
  connect(ben);
  // Their changes go up by themselves here: the last one of all waits.
  sql('UPDATE people SET changes_wait = 0;'); const lead = ids.at(-1);
  for (const [k, what] of ['Let the rope hang lower', 'Dusk, and the lamps on'].entries()) { const html = art(NAMES.at(-1), NAMES.length - 1, k + 1).replace('</h1>', `, ${k + 1}</h1>`), f = await front(html); await ben.ai('update_page', { id: lead, html, ...f, change_description: what }); }
  // What was changed in an earlier month stands under it, small.
  sql(ids.slice(0, 4).map((id, k) => `UPDATE pages SET made_at = made_at - ${(70 + 32 * k) * 86_400_000} WHERE id = '${id}'; UPDATE page_versions SET at = at - ${(70 + 32 * k) * 86_400_000} WHERE page_id = '${id}';`).join(' '));
  await app.goto(app.url()); await app.locator('.tabs').getByRole('button', { name: 'Mine' }).click(); await app.locator('.mbench').waitFor(); await app.waitForTimeout(1500);
  const box = (s) => app.locator(s).first().evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }), title = () => app.locator('.bench-head h2').innerText();
  const at = benchOf(1440, 900);
  check((await box('.bench-frame')).join() === [at.m, 96, at.w, at.h].join(), `the frame stands where it was drawn: ${await box('.bench-frame')}`);
  check(await app.locator('.bench-hands').evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length) === at.hands && await app.locator('.bench-hands .pile').count() === 6, 'the shelf in whole rows of hands'); check(await app.locator('.mbench .mon .old').count() === 4, 'an earlier month under its name, small');
  check(await title() === NAMES.at(-1), 'on the bench, the one changed last'); await until(async () => await app.locator('.bench-row').count() === 3, 'its versions');
  check((await app.locator('.bench-row b').allInnerTexts())[0] === 'Dusk, and the lamps on', 'the newest first, by what was said'); await shot('1-bench');
  const n = async (f) => app.locator('.bench-hands .pile').nth(f);
  await (await n(2)).hover(); await until(async () => await title() === NAMES.at(-3), 'the one rested on, on the bench', 2000); await app.waitForTimeout(500); check(await app.locator('.bench-pic .over').count() === 1, 'and nothing of the last one is kept under it'); await shot('2-rested');
  if (process.env.SLOW) { await app.evaluate(() => { window.__l = []; new PerformanceObserver((l) => window.__l.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ type: 'longtask' }); }); for (const k of [3, 4, 5, 1, 0, 2]) { await (await n(k)).hover(); await app.waitForTimeout(700); } console.log('longer than 50 ms:', await app.evaluate(() => window.__l.join())); }
  await app.mouse.move(700, 880); await app.waitForTimeout(300); check(await title() === NAMES.at(-3), 'and it stays there'); await (await n(0)).hover(); await until(async () => await title() === NAMES.at(-1), 'the first again', 2000);
  const pic = () => app.locator('.bench-pic .over').last().locator('img').getAttribute('src'), was = await pic(); await app.locator('.bench-row').nth(1).hover(); await until(async () => await pic() !== was, 'an earlier version in the frame', 2000); await shot('3-version'); await app.mouse.move(700, 20); await until(async () => await pic() === was, 'the work again', 2000);
  await app.setViewportSize({ width: 1440, height: 700 }); await app.waitForTimeout(500); await app.locator('.mshelves').evaluate((e) => e.scrollTo(0, 300)); await app.waitForTimeout(400); check((await box('.bench-hands'))[1] < 90, 'the shelf goes by'); check((await box('.bench-frame'))[1] === 96, 'and the bench stays'); check((await box('.header > .mark'))[1] > 0, 'and so does the name over it'); await shot('4-gone-by'); await app.locator('.mshelves').evaluate((e) => e.scrollTo(0, 0)); await app.setViewportSize({ width: 1440, height: 900 }); await app.waitForTimeout(500); await (await n(1)).hover(); await app.waitForTimeout(300); await (await n(0)).hover(); await until(async () => await title() === NAMES.at(-1), 'the first again', 2000);
  for (const s of ['.bench-play', '.bench-change', '.bench-row', '.bench .pile-more']) check((await box(s))[3] >= 44, `${s} is 44 px`);
  const tap = async (s, i = 0) => { const b = await app.locator(s).nth(i).boundingBox(); await app.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }; await app.waitForTimeout(500); await tap('.bench-change'); await ben.line.waitFor({ timeout: 6000 }); await shot('5-change'); await until(async () => (await ben.stage())?.name === `${NAMES.at(-1)}, 2`, 'something to say to it, over it'); await app.keyboard.press('Escape'); await ben.over.waitFor({ state: 'detached' }); await app.waitForTimeout(600); await app.keyboard.press('Escape'); await app.waitForTimeout(900); await app.mouse.click(68, 56);
  await app.locator('.mbench').waitFor(); await until(async () => !(await app.locator('.app[data-focus]').count()), 'Mine again'); check(await app.locator('.mshelves').evaluate((e) => e.scrollTop) === 0, 'where it was left'); await app.waitForTimeout(600);
  await tap('.bench-row', 1); const seen = () => app.evaluate(() => [...document.querySelectorAll('iframe')].filter((f) => { const r = f.getBoundingClientRect(); if (r.width < 200 || getComputedStyle(f).visibility === 'hidden') return false; for (let e = f; e; e = e.parentElement) if (getComputedStyle(e).opacity === '0') return false; return true; }).map((f) => /was=(\d+)/.exec(f.src)?.[1] ?? 'now').join());
  await until(async () => await seen() === '2', 'the version pressed, and nothing over it');
  await app.mouse.click(68, 56); await until(async () => !(await app.locator('.app[data-view]').count()), 'Back: Mine'); await app.waitForTimeout(700); check(await title() === NAMES.at(-1), 'with the same on the bench'); await tap('.bench-row', 1); await until(async () => await seen() === '2', 'it again');
  await app.waitForTimeout(900); await shot('6-earlier');
  // Upright: its versions in a strip under the first one, and the others three across.
  await app.mouse.click(68, 56); await until(async () => !(await app.locator('.app[data-view]').count()), 'Mine once more');
  await app.setViewportSize({ width: 390, height: 844 }); await app.locator('.mfan .pile-strip button').nth(2).waitFor({ timeout: 6000 }); await app.waitForTimeout(700); await shot('7-upright');
  check(!(await app.locator('.mbench').count()), 'no bench upright'); check(await app.locator('.piles').evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 3, 'three across');
  check((await box('.pile-strip i')).slice(2).join() === '44,55' && (await box('.pile-strip button'))[3] >= 44, 'a version is 44 by 55'); check(await app.locator('.mshelves').evaluate((e) => e.scrollWidth <= e.clientWidth), 'nothing hangs over the side');
  await tap('.pile-strip button', 2); await until(async () => await seen() === '1', 'the first version pressed, and nothing over it'); await app.waitForTimeout(700); await shot('8-upright-version');
  // A change that waits for them: said on the bench, and theirs to see.
  await app.mouse.click(68, 56); await until(async () => !(await app.locator('.app[data-view]').count()), 'Mine at last');
  { sql('UPDATE people SET changes_wait = 1;'); const html = art(NAMES.at(-1), NAMES.length - 1, 3).replace('</h1>', ', 3</h1>'), f = await front(html); await ben.ai('update_page', { id: lead, html, ...f, change_description: 'A door in the hill' }); }
  await app.setViewportSize({ width: 1440, height: 900 }); await app.goto(app.url()); await app.locator('.tabs').getByRole('button', { name: 'Mine' }).click(); await app.locator('.mbench').waitFor(); await app.waitForTimeout(1500); check(await app.locator('.bench .pile-tag').innerText() === 'New version, only you', 'one that waits for them, on the bench'); await shot('9-waits');
  // A preview taken away while it is measured says so once (Preview.tsx, its own matter): nothing is seen of it.
  const errors = ben.errors.filter((e) => !e.includes("reading 'clientWidth'")); check(!errors.length, `no errors ${errors}`); console.log('bench: all ok');
} finally { await done(); }
