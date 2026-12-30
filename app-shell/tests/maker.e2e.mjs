// A maker's page is never a dead end, in a real browser on the real worker: who it is stands there at once and stays where the server has no
// page to give or does not answer, and on one's own what is not in the Lounge stands too, each with the switch that sends it.
//   vite build && node tests/maker.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const t = await two(8813), { ana, ben, sql } = t, p = ana.app, at = (id, lounge) => sql(`UPDATE pages SET lounge_at = ${lounge}, link_gen = 1 WHERE id = '${id}'`);
const put = async (who, name, c) => (await who.j('/api/pages', 'POST', { title: name, subject: name, color: c, html: work(name, c, '#fff') })).id;
const maker = p.locator('.maker'), names = () => maker.locator('.card-name').allInnerTexts();
try {
  await p.setViewportSize({ width: 390, height: 844 }); sql("UPDATE people SET shown_name = 'Ben' WHERE id = (SELECT id FROM people ORDER BY rowid DESC LIMIT 1)");
  const harbour = await put(ben, 'Harbour', '#22605a'), glass = await put(ben, 'Glass', '#7a4a22'); at(harbour, Date.now()); at(glass, Date.now() - 1000);
  // Two of Ben's in the Lounge. The word for his page does not come through at first: who he is and his works stand there meanwhile.
  let fails = 2; await ana.ctx.route(/\/api\/maker\?/, (r) => (fails-- > 0 ? r.abort() : r.continue()));
  await p.goto(t.BASE + '/'); await p.waitForTimeout(1500);
  const whose = p.getByRole('button', { name: /Ben/ }).first(); await whose.click(); await maker.waitFor(); await p.waitForTimeout(300);
  check(await maker.locator('h2').innerText() === '@Ben' && (await names()).length === 2, `who it is and their works stand before a word came through (${await names()})`); await ana.shot('1-no-word');
  await until(() => maker.locator('.maker-count').count(), 'the page is asked for again by itself'); check(await maker.locator('.maker-follow').count() === 1, 'and can be followed then'); await maker.getByRole('button', { name: 'Back' }).click(); await maker.waitFor({ state: 'detached' });
  // Taken out of the Lounge while Ana still has it on her screen: her press is not met by an empty page.
  at(harbour, 'NULL'); at(glass, 'NULL'); await whose.click(); await maker.waitFor(); await p.waitForTimeout(900);
  check(await maker.locator('h2').innerText() === '@Ben' && await maker.locator('.card').count() > 0 && !/not open/.test(await maker.innerText()), 'one whose works left the Lounge is still who they are'); await ana.shot('2-left');
  // Her own, with nothing in the Lounge: her page, her work on it, and the switch that sends it.
  const mine = await put(ana, 'Levain', '#8a5a2b'); await p.goto(t.BASE + '/'); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('.face-me, .end button')?.closest('button')?.click());
  await p.getByRole('button', { name: 'Your page' }).click(); await maker.waitFor(); await p.waitForTimeout(900); await ana.shot('3-own');
  check(await maker.locator('[data-held] .whr').count() === 1 && await maker.locator('.maker-follow').count() === 0, 'on her own page the work that is not in the Lounge stands with its switch');
  const sent = []; p.on('request', (r) => { if (r.url().endsWith(`/api/pages/${mine}/lounge`)) sent.push(r.postData()); });
  const sw = maker.locator('.whr'); await sw.click(); await p.waitForTimeout(500); check(!sent.length, 'the first press says what it would do'); await ana.shot('4-says'); await sw.click();
  await until(() => sent.includes('{"on":true}'), 'the second sends it to the Lounge'); await p.waitForTimeout(600);
  // Its check is another worker's work here: in, it stands among those everybody sees, at the head of the page.
  at(mine, Date.now()); await p.reload(); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('.face-me, .end button')?.closest('button')?.click()); await p.getByRole('button', { name: 'Your page' }).click();
  await until(async () => await maker.locator('.maker-count').count() === 1 && await maker.locator('[data-held]').count() === 0, 'and there it stands among those everybody sees'); await ana.shot('5-in');
  check(!ana.errors.length, `no errors ${ana.errors}`); console.log('maker: all ok');
} finally { await t.done(); }
