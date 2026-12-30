// Who can open a work: only its maker, whoever has its link, everyone. What the button in Mine and the four in what it is say is what the
// server does, asked by a stranger.
//   node tests/level.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8871, { vars: ['LOUNGE_BY_ITSELF:on'] }), { ana, sql, BASE } = t;
try {
  const a = ana.app, make = async (title) => (await ana.j('/api/pages', 'POST', { title, subject: title, color: '#23405a', html: work(title, '#23405a', '#fff') })).id;
  const one = await make('Low tide'), next = await make('High tide'), now = Date.now();
  for (const [id, m] of [[one, 4], [next, 7]]) sql(`INSERT OR REPLACE INTO lounge_auto (page_id, state, due_at, at) VALUES ('${id}', 'goes', ${now + m * 60_000}, ${now})`);
  const its = async (id) => (await ana.j('/api/feed?tab=mine')).pages.find((p) => p.id === id), key = Object.fromEntries(await Promise.all([one, next].map(async (id) => [id, (await its(id)).key])));
  const plays = async (id, k = key[id]) => (await fetch(`${BASE}/play/${id}?k=${k}`, { headers: { 'sec-fetch-dest': 'iframe' } })).status === 200;
  check(await plays(one) && await plays(next), 'both play by their links');
  await a.goto(BASE + '/'); await a.locator('.tabs').getByText('Mine', { exact: true }).click();
  const where = a.locator('.pile[data-hero] .whr'), says = async () => (await where.locator('.ww > span').first().innerText()).replace(/\s+/g, ' '), hero = async () => (await a.locator('.pile[data-hero] .pile-name b').textContent())?.trim();
  await where.waitFor(); const first = await hero(), id = first === 'Low tide' ? one : next, other = id === one ? next : one;
  check(/^Lounge ?in \d+ min$/.test(await says()) && await where.getAttribute('data-st') === 'goes', 'the one on its way stands first and says when'); await a.waitForTimeout(400); await ana.shot('goes');
  // One press holds it, and one more lets it go on with what it had left: its link stays as it was.
  const box = await where.boundingBox(), was = await says(); check(box.height >= 44, `it is a finger high ${box.height}`);
  await where.click(); await until(async () => (await its(id)).rest > 0, 'the server holds it'); check(await says() === 'Held' && !(await its(id)).goes && await plays(id), 'held, its link as it was'); await a.waitForTimeout(400); await ana.shot('held');
  await where.click(); await until(async () => (await its(id)).goes > 0, 'it goes on'); check(await says() === was && await hero() === first, `with what it had left ${await says()}`);
  // The same is said in what it is, in the place of who can open it, where everyone else is kept from it.
  await a.locator('.pile[data-hero] .pile-more').click(); const of = a.locator('.about'); await of.getByRole('button', { name: /^Who can open it: .*Lounge in \d+ min$/ }).click(); await a.waitForTimeout(500); await ana.shot('details');
  await of.getByRole('button', { name: 'Only you', exact: true }).click(); await until(async () => !(await plays(id)) && !(await its(id)).goes, 'the wait and the link stop'); await of.getByRole('button', { name: 'Back' }).click();
  check(await plays(other), 'the other is as it was'); await until(async () => (await hero()) !== first, 'the other one on its way comes first'); await ana.shot('mine');
  // Shared, its link opens as it is copied, and it is another than the one that was closed.
  await a.locator('.pile', { hasText: first }).locator('.pile-more').click();
  await of.getByRole('button', { name: 'Who can open it: Only you' }).click(); await of.getByRole('button', { name: 'Share' }).click();
  await until(async () => (await a.locator('.share-who').innerText()) === 'Only you', 'the sheet says that only they can open it'); check(!(await its(id)).key, 'the sheet opens nothing by itself');
  await a.getByRole('button', { name: 'Copy link' }).click(); await until(async () => (await a.locator('.share-who').innerText()) === 'Link', 'it says that its link is open');
  const k = new URL(await a.evaluate(() => navigator.clipboard.readText())).searchParams.get('k'); await until(() => plays(id, k), 'a stranger opens what was copied'); check(!(await plays(id)), 'the link that was closed stays closed');
  await a.keyboard.press('Escape'); await of.getByRole('button', { name: 'Who can open it: Link' }).waitFor();
  // Everyone, while its check is not in: kept back again, it no longer goes.
  await of.getByRole('button', { name: 'Everyone', exact: true }).click(); await until(async () => { const p = await its(id); return p.waits || p.lounge; }, 'it goes to everyone');
  await of.getByRole('button', { name: 'Only you', exact: true }).click(); await until(async () => { const p = await its(id); return !p.waits && !p.lounge && !p.key; }, 'only you takes back all of it'); check(!(await plays(id, k)), 'nor does its link open');
  // A change that waits for their word, over a work everyone has: its screen and what it is say the same of it, and so does everyone's once it is given.
  t.connect(ana); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${other}'`); const said = await ana.j(`/api/pages/${other}/asks`, 'POST', { words: 'Make it dusk' }); await ana.ai('take_ask', { id: said.ask.id });
  await ana.ai('update_page', { id: other, html: work('Dusk', '#5a3a7a', '#fff'), change_description: 'It is dusk now', ask: said.ask.id });
  const what = async () => { await a.locator('.focus-more').click(); const l = of.getByRole('button', { name: /^Who can open it/ }); await l.waitFor(); const w = (await l.innerText()).trim(); await a.waitForTimeout(400); await ana.shot(`change-${w.replace(/\W+/g, '-')}`); await a.keyboard.press('Escape'); await of.waitFor({ state: 'detached' }); return w; };
  await a.goto(`${BASE}/?p=${other}`); const sw = a.getByRole('group', { name: 'Who can see it' }), on = () => sw.locator('[aria-pressed=true]').innerText();
  await sw.getByRole('button', { name: 'Everyone' }).waitFor(); check(await on() === 'Only you' && await what() === 'New version, only you', 'a change that waits is theirs alone, on its screen and in what it is');
  await a.goto(`${BASE}/?p=${other}`); await sw.getByRole('button', { name: 'Everyone' }).click(); await until(async () => !(await its(other)).yours, 'their word is given'); await a.waitForTimeout(1200); check(await what() === 'Everyone', 'and then it is everyone\'s in both');
  check(!ana.errors.length, `no error in the app ${ana.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await t.done(); process.exit(1); }
