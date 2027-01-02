// The ground of the Lounge, in a real browser on the real worker: the light of the work that stands still there, the next one's over it once the
// scroll rests, and the top of the screen the app's own colour whatever stands; and a work back from its own screen into its card without a jump.
//   vite build && node tests/ambient.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const t = await two(8826), { ana, ben, sql } = t, p = ana.app;
try {
  await p.setViewportSize({ width: 390, height: 844 });
  for (const [title, color] of [['Rose', '#c02050'], ['Moss', '#208040'], ['Sea', '#2050c0'], ['Sand', '#c09020']]) { const { id } = await ben.j('/api/pages', 'POST', { title, subject: title, color, html: work(title, color, '#fff') }); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1, cover = NULL WHERE id = '${id}'`); }
  await p.goto(t.BASE + '/'); await p.locator('.ambient > *').first().waitFor({ state: 'attached' }); await p.waitForTimeout(2200);
  /** The colour at a point of the screen, read off a picture of it. */
  const at = async (x, y) => { const b = (await p.screenshot({ clip: { x, y, width: 2, height: 2 } })).toString('base64'); return p.evaluate(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }, b); };
  const hue = ([r, g, b]) => { const m = Math.max(r, g, b), n = Math.min(r, g, b); return m - n < 6 ? null : m === r ? 'r' : m === g ? 'g' : 'b'; }, lit = () => p.evaluate(() => { const e = [...document.querySelectorAll('.ambient > *')]; return { n: e.length, c: e.at(-1)?.style.backgroundColor ?? '' }; });
  const top = await at(4, 4), first = await lit(), low = await at(6, 560); await ana.shot('1-first');
  check(hue(low) !== null, `the ground has the light of the work that stands (${low})`); check(hue(top) === null, `the top of the screen has none (${top})`);
  await p.locator('.strip').evaluate((e) => e.scrollTo(0, 620)); await until(async () => (await lit()).c !== first.c, 'the next work lights it once the scroll rests', 5000); check((await lit()).n === 2, 'it comes in over the one before'); await p.waitForTimeout(1900); await ana.shot('2-next');
  check((await lit()).n === 1, 'which is then taken away'); check(String(await at(4, 4)) === String(top), 'and the top keeps its colour');
  // Into a work's own screen and back: its picture goes home along one way, and lands in its card.
  await p.locator('.strip').evaluate((e) => e.scrollTo(0, 0)); await p.waitForTimeout(1500); const card = p.locator('.slot[data-lead]'), home = await card.boundingBox(); await p.locator('.card').first().click(); await p.locator('.app[data-view]').waitFor(); await p.waitForTimeout(1800);
  await p.evaluate(() => { window.w = []; const t0 = performance.now(); (function f() { const e = [...document.querySelectorAll('iframe')].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 200 && r.left > -5 && r.left < 60 && r.top < 300)[0]; window.w.push([Math.round(performance.now() - t0), e ? [e.left, e.top, e.width].map(Math.round) : null]); if (performance.now() - t0 < 1800) requestAnimationFrame(f); })(); });
  await p.getByRole('button', { name: 'Back' }).first().click(); await p.waitForTimeout(2000); const w = (await p.evaluate(() => window.w)).filter((x) => x[1]); await ana.shot('3-home'); if (process.env.SAY) console.log(JSON.stringify(w));
  const jump = Math.max(...w.slice(1).map((x, i) => Math.max(...[0, 1, 2].map((k) => Math.abs(x[1][k] - w[i][1][k]))) / Math.max(1, (x[0] - w[i][0]) / 16.7))); check(jump < 24, `back from its screen it never jumps (${Math.round(jump)} px at most in a frame)`);
  const end = w.at(-1)[1]; check(Math.abs(end[1] - home.y) <= 2 && Math.abs(end[0] - home.x) <= 2, `and lands where its card is (${end}; ${Math.round(home.x)}, ${Math.round(home.y)})`);
  // What is told of a work, opened from its card, is told once.
  await p.locator('.work-more').first().click(); await p.locator('.about[data-ready]').waitFor(); await p.waitForTimeout(700); await ana.shot('4-more'); check(await p.locator('.work-say').first().evaluate((e) => getComputedStyle(e).opacity) === '0', 'and under what is told of it, its card says nothing more');
  // Mine and the settings have a light too: that of the work in front of theirs.
  const mine = await ana.j('/api/pages', 'POST', { title: 'Plum', subject: 'Plum', color: '#8020a0', html: work('Plum', '#8020a0', '#fff') }); check(Boolean(mine.id), 'a work of their own'); await p.goto(t.BASE + '/');
  await p.getByRole('button', { name: 'Mine', exact: true }).click(); await p.locator('.covers > .ambient > *').first().waitFor({ state: 'attached' }); await p.waitForTimeout(1800); const ground = await at(4, 700); await ana.shot('5-mine');
  check(hue(ground) !== null, `Mine has the light of the work in front (${ground})`); check(hue(await at(4, 4)) === null, 'and the top of it has none');
  check(!ana.errors.length, `no errors ${ana.errors}`); console.log('ambient: all ok');
} finally { await t.done(); }
