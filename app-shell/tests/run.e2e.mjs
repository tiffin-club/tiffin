// Works that go on from one another: one card in the Lounge, gone through from it, one work where it is only passed; and who paid for one.
//   node tests/run.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8875), { ana, ben, sql } = t;
try {
  const make = async (title, more = {}) => ana.j('/api/pages', 'POST', { title, subject: title, color: '#23405a', html: work(title, '#23405a', '#fff'), ...more });
  const paid = await make('Paid one', { provenance: { sponsor: 'Harbor & Comb' } }), first = await make('Night one', { subject: 'Three nights' });
  const nights = [first, await make('Night two', { subject: undefined, tiffin: first.tiffin }), await make('Night three', { subject: undefined, tiffin: first.tiffin })], end = await make('Alone');
  const now = Date.now(); [paid, ...nights, end].forEach((p, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${p.id}'`));
  const feed = (await ben.j('/api/feed?tab=lounge')).pages; check(feed.find((p) => p.id === paid.id)?.paid === 'Harbor & Comb' && !feed.some((p) => p.id !== paid.id && p.paid), 'the Lounge says who paid, of that one alone');
  const b = ben.app, on = () => b.evaluate(() => document.querySelector('.reel .leaf[data-rel="0"] .card')?.getAttribute('aria-label') ?? null), nth = () => b.locator('.beside-nth').getAttribute('aria-label');
  // First in the Lounge it is as wide as any other first work, on a wide screen and on a phone.
  const wide = async () => { await b.goto(t.BASE + '/'); await b.locator('.work:first-child .slot').waitFor(); await b.waitForTimeout(600); return b.evaluate(() => { const w = document.querySelector('.work:first-child'), q = w.querySelector('.slot').getBoundingClientRect(), s = w.querySelector('.work-say').getBoundingClientRect(); return { run: w.hasAttribute('data-run'), w: q.width, h: q.height, edges: [...w.querySelectorAll('.work-run > i')].map((e) => Math.round(e.getBoundingClientRect().right - q.right)), over: q.right > s.left && q.bottom > s.top }; }); };
  const only = (ids) => sql(`UPDATE pages SET lounge_at = CASE WHEN id IN (${ids.map((id) => `'${id}'`)}) THEN ${now} END`);
  only([paid.id]); const lone = await wide(); only(nights.map((p) => p.id)); const run = await wide(); await ben.shot('run-first');
  check(!lone.run && run.run && Math.abs(lone.w - run.w - 24) <= 1 && Math.abs(lone.h - run.h) <= 1 && `${run.edges}` === '24,12' && !run.over, `first, a series stands as a work does: ${JSON.stringify([lone, run])}`); only([paid, ...nights, end].map((p) => p.id));
  await b.goto(t.BASE + '/'); const card = b.locator('.work[data-run]').first(); await card.waitFor();
  check((await b.locator('.work').count()) >= 3 && (await card.locator('.work-words b').textContent()) === 'Three nights' && (await card.locator('.work-run > i').count()) === 2, 'the series is one card by its own name, two edges behind it');
  check((await b.locator('.work .paid').first().textContent()) === 'Sponsored by Harbor & Comb', 'beside its maker, who paid'); await ben.shot('lounge');
  const turn = async (up) => { await b.mouse.move(400, 400); await b.mouse.wheel(0, up ? 300 : -300); await b.waitForTimeout(900); };
  await card.locator('.card').click(); const at = await until(on, 'its screen'); check(/^\d of 3 in Three nights$/.test(await nth()), 'which of them it is'); await ben.shot('screen');
  const names = nights.map((p) => p.title), i = names.indexOf(at), hand = b.locator('.kin-run .kin-row'), press = async (n) => { const r = await hand.boundingBox(); await b.mouse.click(r.x + r.width * (n + .5) / 3, r.y + r.height / 2); };
  if (i !== 0) await press(0); await until(async () => (await on()) === names[0] && /^1 of 3/.test(await nth()), 'the one that was picked stands here');
  await turn(true); await until(async () => (await on()) === names[1], 'up is the next of the series'); await turn(true); await until(async () => (await on()) === names[2], 'and the last'); await turn(true); await until(async () => !names.includes(await on()), 'then the work that lay after its card');
  for (let k = 0; k < 3 && await on(); k++) { await b.keyboard.press('Escape'); await b.waitForTimeout(600); }
  check(!(await on()), 'Back is the Lounge'); check((await b.locator('.work[data-run] .card').first().getAttribute('data-page')) === nights[2].id, 'its card stands where they stopped');
  // Passed on the way: one of them, then what comes after.
  await b.locator(`.work .card[data-page="${paid.id}"]`).first().click(); await until(async () => (await on()) === 'Paid one', 'the one before'); check(await b.locator('.beside-meta .paid').isVisible(), 'its screen says who paid');
  await b.locator('.beside-play').click(); await until(() => b.evaluate(() => { const o = (e) => { if (!e) return false; const c = getComputedStyle(e); return c.visibility === 'visible' && Number(c.opacity) > .01; }; return o(document.querySelector('.reel-name .paid')) && !o(document.querySelector('.reel-name b')); }), 'in the whole screen its name goes and who paid stays'); await ben.shot('whole');
  const seen = []; for (let k = 0; k < 4; k++) { await turn(true); seen.push(await on()); } check(names.filter((n) => seen.slice(0, 3).includes(n)).length === 1, `one of the series is passed: ${seen}`);
  check(!ben.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ben.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ben.shot('failed'); await t.done(); process.exit(1); }
