// What came of an ask, shown to the maker of the work it was made from (src/ask/asks.ts), and answered: the whole way round between two
// people, from the first words to the answer's return, on the real worker in a real browser. Their AIs' calls are real calls to /mcp,
// made by this script.
//   vite build && node tests/show.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { BASE, sql, ana, ben, connect, put, front, done } = await two(8833);
try {
  connect(ana); connect(ben);
  const harbour = await put(ben, 'Night harbour', work('Night harbour', '#10243A', '#F3E9D2')); await ben.j(`/api/pages/${harbour}/remixable`, 'POST', { on: true }); sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${harbour}'`);
  /** A press on the rail, which goes away by itself while a work plays. */
  const rail = async (who, label) => { await who.app.mouse.move(180, 300); await who.app.mouse.move(220, 330); await until(() => who.app.evaluate((l) => { const b = [...document.querySelectorAll(`.rail [aria-label="${l}"]`)].find((x) => x.getBoundingClientRect().width); b?.click(); return Boolean(b); }, label), label); };
  /** What someone asked, made by their AI: the page it came to. */
  const make = async (who, page, title, ground, ink, said) => {
    const [a] = (await who.j(`/api/pages/${page}/asks`)).mine, html = work(title, ground, ink); await who.ai('take_ask', { id: a.id });
    return /id: (pg_[a-z0-9]+)/.exec(await who.ai('publish_page', { ask: a.id, subject: title, title, html, ...await front(html), change_description: said }))?.[1];
  };

  // ---- Ana says it over his work; it comes to her alone.
  await ana.play(harbour); await until(() => ana.row(), 'the way to say something'); await ana.shot('r1-watching'); await ana.say('Snow on the harbour, and quieter');
  const snow = await make(ana, harbour, 'Snow harbour', '#DCE6EE', '#1B2B3C', 'Snow falls, the waves slow down');
  await until(async () => (await ana.stage())?.id === snow, 'her spin-off'); await until(async () => await ana.says() === 'Snow falls, the waves slow down', 'what changed'); await ana.shot('r2-came');
  await ben.app.goto(BASE + '/'); await ben.app.waitForTimeout(1200);
  check((await ben.j('/api/asks')).shown.length === 0 && !await ben.app.locator('.tabs [data-fresh]').count(), 'what she made is hers alone, and nothing tells him of it');

  // ---- One press shows it to him; he finds it from the home, knowing nothing of it.
  await ana.press('Show Ben'); await ana.app.getByText('Shown to Ben', { exact: true }).first().waitFor({ timeout: 6000 }); await ana.shot('r3-shown');
  check(true, 'one press where it came shows it to him, and says what went');
  await ben.app.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await ben.app.getByText('Ana: Snow on the harbour, and quieter', { exact: true }).last().waitFor({ timeout: 12_000 }); await ben.app.locator('.tabs [data-fresh]').waitFor({ timeout: 4000 }); await ben.shot('r1-told');
  check(true, 'he is told who said what, wherever he is, and Mine carries a mark');
  await ben.app.goto(BASE + '/'); await ben.app.locator('.tabs').getByRole('button', { name: /^Mine/ }).click(); await ben.app.waitForTimeout(900); await ben.shot('r2-mine');
  const card = ben.app.locator('.mshelves .cover', { has: ben.app.getByText('Received', { exact: true }) }); check(await card.locator('.cover-new').count() === 1, 'in Mine it lies in Received, marked as new');
  await ben.play(harbour); await until(async () => await ben.says() === 'Ana: Snow falls, the waves slow down', 'what she made, said over his own work'); await ben.shot('r3-over-his');
  check((await ben.stage()).id === harbour, 'over his own work it is said, and his work plays on: nothing is swapped');
  await ben.press('Play'); await until(async () => (await ben.stage())?.id === snow, 'hers on his stage'); await ben.shot('r4-hers');
  await until(async () => await ben.says() === 'Ana: Snow falls, the waves slow down', 'who made it, and what changed'); await ben.press('Before'); await until(async () => (await ben.stage())?.id === harbour, 'his own again'); await ben.press('After'); await until(async () => (await ben.stage())?.id === snow, 'and hers');
  check(true, 'one press plays hers, and one more his own beside it');
  await ben.press(); const row = await ben.talk.textContent(); check(row.includes('Snow on the harbour, and quieter') && row.includes('Snow falls, the waves slow down'), 'who said what, and what changed, stand together'); await ben.shot('r5-who-what'); await ben.quit();

  // ---- She learns that he saw it, and that he likes it.
  await rail(ben, 'Like');
  await ana.app.goto(BASE + '/'); await ana.app.getByText('Ben likes it', { exact: true }).last().waitFor({ timeout: 12_000 }); await ana.shot('r4-liked'); check(await ana.app.evaluate(() => /assets\/front\.jpg/.test(document.querySelector('.notice .swatch')?.style.background ?? '')), 'she is told that he likes it, with the picture of what she made');
  await ana.app.locator('.tabs').getByRole('button', { name: /^Mine/ }).click(); await ana.app.locator('.mshelves .cover', { hasText: 'Spin-off · Today' }).first().waitFor({ timeout: 6000 }); await ana.app.waitForTimeout(700); await ana.shot('r4-mine'); check(true, 'and Mine says which of hers is a spin-off');

  // ---- He answers on hers, in the same way, and shows it back.
  await ben.say('Keep the snow, light one lamp');
  const lamp = await make(ben, snow, 'Snow and a lamp', '#25364A', '#F6C667', 'One lamp in the snow');
  await until(async () => (await ben.stage())?.id === lamp, 'his answer'); await until(async () => await ben.says() === 'One lamp in the snow', 'what changed'); await ben.shot('r6-answer'); await ben.press('Show Ana'); await ben.app.getByText('Shown to Ana', { exact: true }).first().waitFor({ timeout: 6000 });
  await ana.app.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); const back = ana.app.getByText('Ben: Keep the snow, light one lamp', { exact: true }).last(); await back.waitFor({ timeout: 12_000 }); await ana.shot('r5-answered');
  await back.click(); await until(async () => (await ana.stage())?.id === lamp, 'his answer on her stage'); await until(async () => await ana.says() === 'Ben: One lamp in the snow', 'who made it'); await ana.shot('r6-his-answer');
  await ana.press('Before'); await until(async () => (await ana.stage())?.id === snow, 'hers beside it'); check(true, 'his answer comes back to her the same way, made from hers');
  check((await ben.stage()).id === lamp && (await ben.j(`/api/pages/${harbour}/asks`)).mine.length === 0, 'and his own work is as it was');

  // ---- The line of the three, as each of them sees it: whose each step is, what was said, and what changed.
  const line = async (who) => {
    await rail(who, 'More');
    await who.app.getByRole('button', { name: 'Details' }).click(); await who.app.getByRole('button', { name: /^The line of this work, 3 steps/ }).click();
    const view = who.app.getByRole('dialog', { name: /^The line of/ }); await view.waitFor(); await who.shot('r8-line');
    return { names: await view.locator('.ln-map button').evaluateAll((es) => es.map((e) => [e.querySelector('b').textContent, e.getAttribute('aria-label')])), says: await view.locator('.ln-what p').innerText(), close: async () => { await who.app.keyboard.press('Escape'); await view.waitFor({ state: 'detached' }); await who.app.keyboard.press('Escape'); } };
  };
  const hers = await line(ana), his = await line(ben);
  // Under its picture a step says its words where they have the room, else which it is (lineway.ts stepIn); called by a screen reader, always its words.
  const named = (l, want) => l.names.length === want.length && l.names.every(([b, all], i) => (b === want[i] || (b === 'Spin-off' && all.endsWith(want[i]))));
  check(named(hers, ['Ben', 'Snow on the harbour, and quieter', 'Ben']), 'on her phone: his work, what she said to it, and his answer ' + JSON.stringify(hers.names));
  check(named(his, ['Original', 'Ana', 'Keep the snow, light one lamp']) && /Keep the snow, light one lamp\s+One lamp in the snow/.test(his.says), 'at his desk: his own, hers, and what he said to hers ' + JSON.stringify([his.names, his.says]));
  await hers.close(); await his.close();

  // ---- Put away, and taken back.
  await ana.press('After'); await until(async () => (await ana.stage())?.id === lamp, 'his again'); await ana.press(); await ana.app.getByRole('button', { name: 'Hide what Ben made' }).click(); await until(async () => (await ana.j('/api/asks')).shown.length === 0, 'put away'); check(true, 'she can put it away');
  await ana.play(snow); await ana.open(); await ana.shot('r7-past'); await ana.app.getByRole('button', { name: 'What was said before' }).click(); await ana.app.getByRole('button', { name: 'Take back' }).click(); await until(async () => (await ben.j('/api/asks')).shown.length === 0, 'taken back'); await ana.shot('r7-taken-back');
  await ben.app.goto(`${BASE}/?p=${snow}`); await ben.app.waitForTimeout(1500); check((await ben.stage())?.id !== snow, 'and take back what she showed: it opens for him no more');
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
