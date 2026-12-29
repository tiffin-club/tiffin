// The open source a work stands on: a press on a name opens what else stands on it here, a held one or the other button its page on GitHub.
//   node tests/source.e2e.mjs        (SHOTS=<dir> to keep screenshots; SWAP=1 for a phone)
import { check, two, until, work } from './two.mjs';
const t = await two(8877), { ana, ben, sql } = t;
try {
  const tide = { name: 'tide-loom', url: 'https://github.com/Marlow-Works/tide-loom', license: 'MIT' }, lone = { name: 'quiet', url: 'https://github.com/nightjar/quiet' };
  const make = async (title, open_source) => (await ana.j('/api/pages', 'POST', { title, subject: title, color: '#23405a', html: work(title, '#23405a', '#fff'), open_source })).id;
  // GitHub said before that both are there (listed.ts), so none is asked here.
  for (const u of [tide.url, lone.url]) sql(`INSERT INTO public_repos (url, at) VALUES ('${u.toLowerCase()}', ${Date.now()})`);
  const one = await make('Harbour', [tide, lone]), two2 = await make('Weaving', [{ ...tide, url: tide.url.toLowerCase() }]), own = await make('Not shown', [tide]);
  const now = Date.now(); [one, two2].forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`)); await ben.j(`/api/pages/${one}/like`, 'POST', {});
  const got = await ben.j('/api/built?url=' + encodeURIComponent(tide.url)); check(got.name === 'tide-loom' && got.pages.map((p) => p.id).join() === [one, two2].join() && !got.pages.some((p) => p.id === own), 'only what is in the Lounge');
  const b = ben.app, phone = (b.viewportSize()?.width ?? 0) < 700; await b.goto(t.BASE + '/'); await b.locator('.work').first().waitFor();
  if (phone) await b.locator(`.work:has([data-page="${one}"]) .work-more`).first().click(); else await b.locator(`.work .card[data-page="${one}"]`).first().click();
  const names = b.locator('.beside-list button'), open = b.getByRole('button', { name: 'Open source on GitHub, 2' }); await open.click(); check((await names.count()) === 2, 'both names'); await names.first().locator('b').evaluate((e) => { e.textContent = 'A community sample library with a long name'; }); check(await names.first().locator('svg').evaluate((e) => e.getBoundingClientRect().width >= 18), 'a long name leaves its mark whole');
  await b.waitForTimeout(600); await names.first().click(); const page = b.locator('.maker[data-lib]'); await page.waitFor(); await b.waitForTimeout(500);
  check((await page.locator('h2').textContent()) === 'tide-loom' && (await page.locator('[data-page]').count()) === 2 && (await page.locator('.work-maker').count()) === 2, 'its page: the works, each with who made it'); await ben.shot('channel');
  await page.locator('.maker-follow').click(); const sheet = b.locator('.hub-sheet'); await sheet.waitFor(); check((await sheet.locator('a').getAttribute('href')) === tide.url && /Marlow-Works/.test(await sheet.textContent()), 'its page on GitHub, in here'); await ben.shot('github');
  await b.keyboard.press('Escape'); await until(async () => !(await sheet.count()), 'the sheet goes'); check(await page.isVisible(), 'and its page stands'); await page.locator('.maker-close').click(); await until(async () => !(await page.count()), 'Back');
  await open.waitFor(); if (phone) { await names.first().waitFor(); check((await names.count()) === 2, 'the work is there, its names open as they were'); } else if (!(await names.count())) await open.click(); await b.waitForTimeout(600);
  const r = await names.first().boundingBox(); if (phone) { const c = await b.context().newCDPSession(b), at = { x: r.x + 20, y: r.y + 20 }; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await b.waitForTimeout(500); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else await names.first().click({ button: 'right' });
  await sheet.waitFor(); await b.waitForTimeout(400); check((await sheet.count()) === 1 && !(await page.count()), 'held, or the other button: GitHub at once'); await sheet.getByRole('button', { name: 'Close' }).click();
  check(!ben.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ben.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ben.shot('failed'); await t.done(); process.exit(1); }
