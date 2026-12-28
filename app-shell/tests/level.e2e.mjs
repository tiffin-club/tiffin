// Who can open a work: only its maker, whoever has its link, everyone. What the switch in Mine and the four in what it is say is what the
// server does, asked by a stranger.
//   node tests/level.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';
const t = await two(8871), { ana, sql, BASE } = t;
try {
  const a = ana.app, make = async (title) => (await ana.j('/api/pages', 'POST', { title, subject: title, color: '#23405a', html: work(title, '#23405a', '#fff') })).id;
  const one = await make('Low tide'), next = await make('High tide'), now = Date.now();
  for (const [id, m] of [[one, 4], [next, 7]]) sql(`INSERT OR REPLACE INTO lounge_auto (page_id, state, due_at, at) VALUES ('${id}', 'goes', ${now + m * 60_000}, ${now})`);
  const its = async (id) => (await ana.j('/api/feed?tab=mine')).pages.find((p) => p.id === id), key = Object.fromEntries(await Promise.all([one, next].map(async (id) => [id, (await its(id)).key])));
  const plays = async (id, k = key[id]) => (await fetch(`${BASE}/play/${id}?k=${k}`, { headers: { 'sec-fetch-dest': 'iframe' } })).status === 200;
  check(await plays(one) && await plays(next), 'both play by their links');
  await a.goto(BASE + '/'); await a.locator('.tabs').getByText('Mine', { exact: true }).click();
  const goes = a.locator('.pile-goes'), hero = async () => (await a.locator('.pile[data-hero] .pile-name b').textContent())?.trim();
  await goes.waitFor(); const first = await hero(), id = first === 'Low tide' ? one : next, other = id === one ? next : one;
  check(/^Everyone in \d+ min$/.test(await goes.getByRole('button').nth(1).innerText()), 'the one on its way stands first and says when');
  await goes.getByRole('button', { name: 'Only you' }).click();
  await until(async () => !(await plays(id)) && !(await its(id)).goes, 'the wait and the link stop');
  check(await plays(other), 'the other is as it was'); await until(async () => (await hero()) !== first, 'the other one on its way comes first'); await ana.shot('mine');
  // Shared, its link opens as it is copied, and it is another than the one that was closed.
  await a.locator('.pile', { hasText: first }).locator('.pile-more').click(); const of = a.locator('.about');
  await of.getByRole('button', { name: 'Who can open it: Only you' }).click(); await of.getByRole('button', { name: 'Share' }).click();
  await until(async () => (await a.locator('.share-who').innerText()) === 'Only you', 'the sheet says that only they can open it'); check(!(await its(id)).key, 'the sheet opens nothing by itself');
  await a.getByRole('button', { name: 'Copy link' }).click(); await until(async () => (await a.locator('.share-who').innerText()) === 'Link', 'it says that its link is open');
  const k = new URL(await a.evaluate(() => navigator.clipboard.readText())).searchParams.get('k'); await until(() => plays(id, k), 'a stranger opens what was copied'); check(!(await plays(id)), 'the link that was closed stays closed');
  await a.keyboard.press('Escape'); await of.getByRole('button', { name: 'Who can open it: Link' }).waitFor();
  // Everyone, while its check is not in: kept back again, it no longer goes.
  await of.getByRole('button', { name: 'Everyone', exact: true }).click(); await until(async () => { const p = await its(id); return p.waits || p.lounge; }, 'it goes to everyone');
  await of.getByRole('button', { name: 'Only you', exact: true }).click(); await until(async () => { const p = await its(id); return !p.waits && !p.lounge && !p.key; }, 'only you takes back all of it'); check(!(await plays(id, k)), 'nor does its link open');
  check(!ana.errors.length, `no error in the app ${ana.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await t.done(); process.exit(1); }
