// What people say to each other about a work, in a real browser on the real worker: one of it under its card in the Lounge, the thread it opens,
// whom each answers and when, the first word under a work nobody has spoken of, and the work that plays on above it at the size it has.
//   vite build && node tests/thread.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const t = await two(8818), { ana, ben, sql } = t, p = ana.app;
try {
  await p.setViewportSize({ width: 390, height: 844 });
  const put = async (w, title, color, at) => { const { id } = await w.j('/api/pages', 'POST', { title, subject: title, subtitle: `${title}, by the sea`, color, html: work(title, color, '#fff') }); sql(`UPDATE pages SET lounge_at = ${at}, link_gen = 1 WHERE id = '${id}'`); return id; };
  const id = await put(ben, 'Harbour', '#22605a', Date.now());
  const say = async (w, text, replyTo, to) => (await w.j('/api/comment', 'POST', { page: id, text, replyTo, to })).items;
  const top = (await say(ana, 'Could there be one at night?'))[0].id; let r = (await say(ben, 'Hold it down', top))[0].replies; await say(ana, 'Oh, gold', top, r[0].id);
  for (const n of ['One', 'Two']) await say(ben, n, top); sql(`UPDATE comments SET at = at - 7200000 WHERE id = '${top}'`);

  await p.goto(t.BASE + '/'); const line = p.locator('.work-said'); await line.first().waitFor(); await p.waitForTimeout(1500); await ana.shot('1-lounge');
  check(/^AnaCould there be one at night\?$/.test(await line.first().locator('span').textContent()), 'a card in the Lounge carries one thing people say of it'); const b = await line.first().boundingBox(); check(b.height >= 44, `and it is ${b.height} px to press`);
  await line.first().click(); await p.locator('.comments .c-row').first().waitFor(); await p.waitForTimeout(900); await ana.shot('2-thread');
  check(await p.locator('.c-row time').first().textContent() === '2h', 'pressed, the talk opens, and each says when'); check(await p.locator('.c-row[data-reply]').count() === 2 && await p.locator('.c-rest').textContent() === '2 more', 'of four replies the last two stand');
  await p.locator('.c-rest').click(); check(await p.locator('.c-row[data-reply]').count() === 4, 'and the rest come by a press'); check(await p.locator('.c-whom').count() === 1 && (await p.locator('.c-whom').textContent()).includes('Ben'), 'a reply to a reply says whom it answers'); await ana.shot('3-whole');
  // Answered from here, once for two presses, and brought into sight.
  await p.locator('.c-row[data-reply]').filter({ hasText: 'Two' }).getByRole('button', { name: 'Reply' }).click(); check((await p.locator('.c-to').textContent()).includes('Two'), 'what is answered stands over the field'); await p.locator('.c-compose input').fill('Three'); await p.evaluate(() => { const f = document.querySelector('.c-compose'); f.requestSubmit(); f.requestSubmit(); });
  await p.locator('.c-row[data-sent]').waitFor(); await p.waitForTimeout(700); check(await p.locator('.c-row', { hasText: 'Three' }).count() === 1, 'sent twice at once, it is said once');
  const at = await p.locator('.c-row[data-sent]').boundingBox(), list = await p.locator('.c-list').boundingBox(); check(at.y >= list.y - 1 && at.y + at.height <= list.y + list.height + 1, 'and it stands in sight'); await p.keyboard.press('Escape'); await p.waitForTimeout(900);
  // On its own screen the work plays on above the talk, at the size it has.
  await p.locator('.card').first().click(); await p.locator('.app[data-view]').waitFor(); await p.waitForTimeout(2200); const size = () => p.evaluate(() => { const f = [...document.querySelectorAll('iframe')].find((e) => { const r = e.getBoundingClientRect(); return r.width > 300 && r.left >= 0 && r.left < 20 && r.top < 300; }); return f ? [f.clientWidth, f.clientHeight] : null; });
  const was = await size(); await p.locator('.view-acts').getByRole('button', { name: /Comments/ }).click(); await p.locator('.comments[data-under]').waitFor(); await p.waitForTimeout(1200); const is = await size(); await ana.shot('4-over');
  check(was && String(was) === String(is), `the work above the talk keeps its size (${was}, ${is})`); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  // Nobody has said a word: its maker's line heads the talk.
  await put(ben, 'Quay', '#8a5a2b', Date.now());
  await p.goto(t.BASE + '/'); await p.waitForTimeout(1800); const says = p.locator('.work', { hasText: 'Quay' }).first().getByRole('button', { name: 'Comments' }); await says.scrollIntoViewIfNeeded(); await says.click(); await p.locator('.c-opens').waitFor(); await p.waitForTimeout(900); await ana.shot('5-first');
  check((await p.locator('.c-opens').textContent()).includes('Quay, by the sea'), 'under a work nobody has spoken of, its maker\'s line heads the talk'); await p.locator('.c-compose input').fill('First'); await p.keyboard.press('Enter'); await until(async () => !(await p.locator('.c-opens').count()) && await p.locator('.c-row').count() === 1, 'and the first word takes its place'); check(true, 'and the first word takes its place');
  check(!ana.errors.length, `no errors ${ana.errors}`); console.log('thread: all ok');
} finally { await t.done(); }
