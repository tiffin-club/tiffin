// New, in the curtain, in a real browser on the real worker (web/src/New.tsx): from the drawer it comes down over the whole width with a line
// already written; a kind puts another; an AI that is not in gets it with the way in, one that is gets it alone; what was sent stands there
// until the work of it comes, and plays from there. On a phone, on one that lies, and on a wide window. SHOTS=<dir> keeps screenshots.
import { check, two, until, work } from './two.mjs';
const t = await two(8984), { ana, ben, sql } = t, p = ana.app;
try {
  const put = async (who, name, color, tags) => (await who.j('/api/pages', 'POST', { title: name, subject: name, color, html: work(name, color, '#fff'), tags })).id;
  const game = await put(ben, 'Harbour', '#22605a', ['game']), house = await put(ben, 'Glass', '#7a4a22', ['architecture']); sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id IN ('${game}', '${house}')`);
  await p.evaluate(() => { window.open = (u) => { (window.__went ??= []).push(u); return null; }; });
  const box = p.locator('.curtain-body'), line = box.getByRole('textbox', { name: 'What to make' });
  const open = async () => { await p.locator('.menu').click(); await p.locator('.drawer[data-on]').waitFor(); await p.waitForTimeout(450); await p.locator('.drawer-new').click(); await line.waitFor(); await p.waitForTimeout(700); };
  const reload = async () => { await p.goto(t.BASE + '/'); await p.locator('.menu').waitFor(); await p.waitForTimeout(900); await p.evaluate(() => { window.open = (u) => { (window.__went ??= []).push(u); return null; }; }); };
  for (const [name, w, h] of [['a phone', 390, 844], ['a small phone', 375, 667], ['a phone that lies', 844, 390], ['a wide window', 1920, 945]]) {
    await p.setViewportSize({ width: w, height: h }); await reload(); await open(); await ana.shot(`new-${w}`);
    const is = await box.evaluate((b) => { const r = b.getBoundingClientRect(), all = [...b.querySelectorAll('.new-line, .new-kinds button, .new-with button, .new-file')].map((e) => e.getBoundingClientRect()), talk = b.querySelector('.talk'); return { wide: Math.round(r.width), all: all.length, in: all.filter((x) => x.bottom <= r.bottom + 1 && x.top >= 0).length, small: all.filter((x) => x.height < 44 || x.width < 44).length, scrolls: talk.scrollHeight - talk.clientHeight }; });
    check(is.wide === w && is.all === is.in && is.small === 0 && is.scrolls <= 1, `${name}: it comes down over all of the width, all of it in sight and under a finger ${JSON.stringify(is)}`);
    check((await line.inputValue()).length > 5, `${name}: a line is there already`);
    const was = await line.inputValue(); await box.getByRole('button', { name: 'Architecture' }).click(); check(await line.inputValue() !== was, `${name}: a kind puts another line there`);
    await p.keyboard.press('Escape'); await until(() => p.locator('.curtain').getAttribute('data-state').then((x) => x === 'closed'), `${name}: Escape puts it away`);
  }
  await p.setViewportSize({ width: 390, height: 844 }); await reload(); await open();
  await line.fill('A lighthouse that blinks my name'); await box.getByRole('button', { name: 'Make it with ChatGPT' }).click(); await p.locator('.cl-paste').waitFor(); await p.waitForTimeout(900); await ana.shot('new-cloth');
  const got = await p.evaluate(() => navigator.clipboard.readText()); check(got.startsWith('Make this and put it on tiffin: A lighthouse that blinks my name') && /[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}/.test(got), 'one not in gets the words and the way in, in one line');
  await p.keyboard.press('Escape'); await p.locator('.cl-six').waitFor(); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.locator('.cl-paste').waitFor({ state: 'detached' }); await p.waitForTimeout(400);
  check((await box.locator('.new-sent').innerText()).includes('Paste it in ChatGPT'), 'what was sent stands there, with where to paste it'); await ana.shot('new-sent');
  t.connect(ana); await reload(); await open(); await box.locator('[data-in]').first().waitFor(); const its = await box.locator('.new-with button').first().getAttribute('aria-label'); check(/, connected$/.test(its), `the one that is in stands first: ${its}`);
  await line.fill('A lighthouse that blinks'); await box.locator('.new-with button').first().click(); await p.waitForTimeout(400);
  check(await p.locator('.cl-paste').count() === 0 && await p.evaluate(() => navigator.clipboard.readText()) === 'Make this and put it on tiffin: A lighthouse that blinks' && (await p.evaluate(() => window.__went ?? [])).length === 1, 'one that is in gets the words alone, and its own page opens'); await ana.shot('new-at');
  const made = await put(ana, 'Lighthouse', '#1f4a7a', ['motion design']); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const play = box.locator('.new-sent [data-play]'); await play.waitFor(); await ana.shot('new-here'); await play.click(); await until(async () => (await ana.stage())?.id === made, 'the work that came plays from there'); await ana.shot('new-plays');
  await p.evaluate(() => history.back()); await reload(); await open(); check(await box.locator('.new-sent').count() === 0, 'and it is said once');
  check(ana.errors.length === 0, `no error on the page ${ana.errors.join(' | ')}`);
} finally { await t.done(); }
