// The button to the talk, over a work: told, on it, and at rest are each to be seen, small and whole at the side of a work, in the row over it, lying down, and at a desk.
//   vite build && node tests/at-work.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8881), { ana, sql } = t, size = ana.app.viewportSize(), b = ana.app;
const SAY = '.focus-say.door', TALK = '.beside-talk > button';
/** What of the button is drawn, and between what its first mark goes in one breath. */
const face = (q) => b.evaluate(async (q) => {
  const on = document.querySelector(q), marks = () => [...on.querySelectorAll(on.matches('.door') ? 'i > svg, .dots' : '.by-ai, .dots')].filter((e) => e.getClientRects().length), seen = [];
  for (const end = performance.now() + 1800; performance.now() < end;) { seen.push(+getComputedStyle(marks()[0]).opacity); await new Promise((r) => requestAnimationFrame(r)); }
  const c = on.getBoundingClientRect(); return { marks: marks().map((e) => (e.matches('.dots') ? 'dots' : 'face')).join(' '), low: Math.min(...seen), high: Math.max(...seen), says: on.getAttribute('aria-label'), in: marks().every((e) => { const r = e.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; }), small: document.querySelector('.app').hasAttribute('data-small') };
}, q);
/** Where it breathes, nothing around it breathes with it. */
const breathes = (f) => f.low < .5 && f.high > .95, still = (f) => f.low > .99;
try {
  t.connect(ana);
  const id = (await ana.j('/api/pages', 'POST', { title: 'Harbour', subject: 'Harbour', color: '#23605a', html: work('Harbour', '#23605a', '#fff') })).id;
  const big = async () => { if (await b.evaluate(() => document.querySelector('.app').hasAttribute('data-small'))) await b.evaluate(() => document.querySelector('.app').removeAttribute('data-small')); await b.waitForTimeout(500); };
  const small = async () => { await until(() => b.evaluate(() => document.querySelector('.app').hasAttribute('data-small')), 'the buttons drawn down'); await b.waitForTimeout(500); };
  const come = async (q = SAY) => { await b.locator(q).first().waitFor(); await b.waitForTimeout(400); };
  const at = async (name) => { await ana.play(id); await come(); const was = await b.evaluate(() => document.querySelector('.app').hasAttribute('data-small')); const whole = was ? null : await face(SAY); await small(); const s = await face(SAY); await b.evaluate((q) => document.querySelector(q).querySelector('i > svg').getAnimations().forEach((a) => { a.pause(); a.currentTime = 800; }), SAY); await ana.shot(`${name}-small`); await b.evaluate((q) => document.querySelector(q).querySelector('i > svg').getAnimations().forEach((a) => a.play()), SAY); return { whole, small: s }; };
  /** On a phone it is one mark in the row over the work, and that one tells. */
  const rowed = async (name, wants) => { await b.setViewportSize(size); await b.waitForTimeout(700); const f = await face(SAY); check(wants(f) && f.marks === 'face' && f.in && !f.small, `${name}, in the row: ${JSON.stringify(f)}`); await ana.shot(`${name}-row`); await b.setViewportSize(WIDE); await b.waitForTimeout(500); };
  const WIDE = { width: 1440, height: 900 }; await b.setViewportSize(WIDE);
  const rest = await at('rest'); check(still(rest.small) && rest.small.marks === 'face' && rest.small.says === 'Change it with Claude', `at rest: ${JSON.stringify(rest)}`); await rowed('rest', still);
  const ask = (await ana.j(`/api/pages/${id}/asks`, 'POST', { words: 'Warmer light', to: 'Claude' })).ask; check(ask?.id, `said: ${JSON.stringify(ask)}`);
  sql(`UPDATE asks SET told_at = ${Date.now()}, told_app = 'Claude' WHERE id = '${ask.id}'`);
  const told = await at('told'); check(breathes(told.small) && told.small.marks === 'face' && told.small.says.endsWith('Told Claude'), `told, small, its face breathes: ${JSON.stringify(told)}`);
  await b.evaluate(() => document.querySelector('.app').removeAttribute('data-small')); const toldBig = await face(SAY); check(breathes(toldBig) && toldBig.marks === 'face', `and whole: ${JSON.stringify(toldBig)}`); await ana.shot('told-whole'); await rowed('told', breathes);
  await ana.ai('take_ask', { id: ask.id });
  const on = await at('on'); check(breathes(on.small) && on.small.marks === 'face' && on.small.says.endsWith('Claude is on it'), `on it, small, its face breathes: ${JSON.stringify(on)}`);
  await b.evaluate(() => document.querySelector('.app').removeAttribute('data-small')); const onBig = await face(SAY); check(still(onBig) && onBig.marks === 'face dots' && onBig.in, `whole, three dots beside it: ${JSON.stringify(onBig)}`); await ana.shot('on-whole'); await rowed('on', breathes);
  for (const [k, v] of [['data-lie', '1'], ['data-lie', '-1'], ['data-beside', '']]) { await b.evaluate(([k, v]) => { document.querySelector('.app').setAttribute(k, v); }, [k, v]); await b.waitForTimeout(500); const f = await face(SAY); check(breathes(f) && f.marks === 'face', `${k} ${v}: ${JSON.stringify(f)}`); await b.evaluate((k) => document.querySelector('.app').removeAttribute(k), k); }
  await big(); await b.emulateMedia({ reducedMotion: 'reduce' }); const calm = await face(SAY); check(still(calm) && calm.marks === 'face dots', 'with less motion it stands still'); await b.emulateMedia({ reducedMotion: 'no-preference' });
  // Beside the work, at a desk.
  sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${id}'`);
  await b.goto(t.BASE + '/'); await b.locator('.work .card').first().click(); await come(TALK); const desk = await face(TALK); check(still(desk) && desk.marks === 'face dots' && /Claude is on it$/.test(desk.says), `at a desk, on it: ${JSON.stringify(desk)}`); await ana.shot('desk-on');
  sql(`UPDATE asks SET state = 'waiting', app = NULL, taken_at = NULL, heard_at = NULL WHERE id = '${ask.id}'`); await b.goto(t.BASE + '/'); await b.locator('.work .card').first().click(); await come(TALK); const deskTold = await face(TALK); check(breathes(deskTold) && deskTold.marks === 'face', `and told: ${JSON.stringify(deskTold)}`);
  check(!ana.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ana.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await t.done(); process.exit(1); }
