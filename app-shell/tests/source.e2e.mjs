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
  for (let i = 0; i < 7; i++) { const id = await make(['Salt', 'Lantern', 'Paper boat', 'Low tide', 'Kite', 'Ember', 'Moss'][i], [tide]); sql(`UPDATE pages SET lounge_at = ${Date.now() - 100000 - i}, link_gen = 1 WHERE id = '${id}'`); }
  const his = (await ben.j('/api/pages', 'POST', { title: 'His own', subject: 'His own', color: '#604020', html: work('His own', '#604020', '#fff'), open_source: [tide] })).id; sql(`UPDATE pages SET lounge_at = ${Date.now() - 200000}, link_gen = 1 WHERE id = '${his}'`);
  const now = Date.now(); [one, two2].forEach((id, i) => sql(`UPDATE pages SET lounge_at = ${now - i * 1000}, link_gen = 1 WHERE id = '${id}'`)); sql(`INSERT INTO marks (person_id, page_id, kind, at) SELECT id, '${two2}', 'like', 1 FROM people LIMIT 2`);
  await ana.j(`/api/pages/${one}/repo`, 'POST', { repo: 'https://github.com/marlow-works/own-code' });
  const got = await ben.j('/api/built?url=' + encodeURIComponent(tide.url)); check(got.name === 'tide-loom' && got.works === 10 && got.pages[0].id === two2 && got.pages[1].id === one && !got.pages.some((p) => p.id === own), 'only what is in the Lounge');
  const b = ben.app, phone = (b.viewportSize()?.width ?? 0) < 700; await b.goto(t.BASE + '/'); await b.locator('.work').first().waitFor();
  if (phone) await b.locator(`.work:has([data-page="${one}"]) .work-more`).first().click(); else await b.locator(`.work .card[data-page="${one}"]`).first().click();
  const names = b.locator('.beside-list a:not([href$="own-code"])'), itself = b.locator('.beside-list a[href$="own-code"]'), open = b.getByRole('button', { name: 'Open source on GitHub, 3' }); await open.click(); check((await names.count()) === 2, 'both names'); await names.first().locator('b').evaluate((e) => { e.dataset.was = e.textContent; e.textContent = 'A community sample library with a long name'; }); check(await names.first().locator('svg').evaluate((e) => e.getBoundingClientRect().width >= 18), 'a long name leaves its mark whole');
  await b.waitForTimeout(600); await names.first().click(); const page = b.locator('.lib'); await page.waitFor(); await b.waitForTimeout(500);
  const box = async (q, i = 0) => { const r = await page.locator(q).nth(i).boundingBox(); return [r.x, r.y, r.width, r.height].map(Math.round); }, near = (a, w, off = 2) => a.every((v, i) => w[i] === null || Math.abs(v - w[i]) <= off);
  check((await page.locator('h2').textContent()) === 'tide-loom' && (await page.locator('.lib-head > span').textContent()) === '10 works made with' && (await page.locator('[data-page]').count()) === 10, 'its name, over how many works are made with it');
  check((await page.locator('[data-page]').first().getAttribute('data-page')) === two2 && (await page.locator('.lib-cover b').first().textContent()) === '2', 'the most loved is the cover, with how loved it is');
  check((await page.locator('.lib-head .lib-hub').getAttribute('href')) === tide.url && (await page.locator('.lib-end').textContent()) === 'Marlow-Works/tide-loom', 'whose it is goes to GitHub, and its address stands at the end');
  // Each where the design has it: a phone's clock is none here, so all stands higher by what it takes.
  const up = phone ? 32 : 0, at = phone ? { name: [24, 132 - up, null, 52], hub: [24, 184 - up, null, 44], cover: [24, 228 - up, 342, 321], faces: [312, 44 - up, 54, 48] } : { name: [56, 128, null, 63], hub: [56, 191, null, 44], cover: [535, 108, null, 652] };
  for (const [k, q] of [['name', 'h2'], ['hub', '.lib-head .lib-hub'], ['cover', '.lib-cover > .card'], ['faces', '.lib-hands']]) if (at[k]) { const r = await box(q); check(near(r, at[k], k === 'cover' && !phone ? 60 : 2), `${k} at ${r}`); }
  await ben.shot('channel'); check(!(await page.locator('.lib-is').count()), 'nobody runs it here before GitHub says so');
  await page.evaluate((e) => { e.scrollTop = 700; }); check((await page.locator('.maker-close').boundingBox()).y === (phone ? 12 : 28), 'Back stays as the page goes by'); await ben.shot('channel-2'); await page.evaluate((e) => { e.scrollTop = 0; });
  // Who made them, and to one of them and back to the same place.
  await page.locator('.lib-hands').click(); const who = b.locator('.lib-with button'); await who.first().waitFor(); await b.waitForTimeout(500); check((await who.count()) === 2 && /ana/i.test(await who.first().textContent()), 'who made them, the one who made most first'); await ben.shot('hands');
  await b.keyboard.press('Escape'); await until(async () => !(await who.count()), 'Escape puts the list away alone'); check(await page.isVisible(), 'and the page stands');
  await page.locator('.lib-hands').click(); await who.first().waitFor(); await who.first().click(); await b.locator('.maker:not(.lib)').waitFor(); await b.locator('.maker:not(.lib) .maker-close').click(); await page.waitFor(); check((await who.count()) === 2, 'Back from a person is the list they were pressed in'); await b.keyboard.press('Escape'); await until(async () => !(await who.count()), 'it goes');
  await page.locator('.maker-close').click(); await until(async () => !(await page.count()), 'Back');
  // Somebody GitHub says runs it.
  sql(`INSERT INTO library_stewards (url, person_id, repo_id, owner_id, github_id, login, role, at, until) SELECT '${tide.url.toLowerCase()}', made_by, 1, 1, 1, 'ana', 'owner', 1, ${Date.now() + 1e9} FROM pages WHERE id = '${one}'`);
  await open.waitFor(); if (phone) { await names.first().waitFor(); check((await names.count()) === 2, 'the work is there, its names open as they were'); } else if (!(await names.count())) await open.click(); await b.waitForTimeout(600);
  check((await names.first().locator('i').textContent()) === '10' && (await names.nth(1).locator('i').textContent()) === '1' && !(await itself.locator('i').count()), 'how many works stand on each, and none is said of its own code'); await ben.shot('names');
  // A held name goes to GitHub as the finger lifts, and so does a press on its own code.
  const cdp = await b.context().newCDPSession(b), r = await names.first().boundingBox(), at2 = { x: r.x + 20, y: r.y + 20 }, tab = (go) => Promise.all([b.context().waitForEvent('page', { timeout: 8000 }), go()]).then(async ([p]) => { const u = p.url() === 'about:blank' ? await p.waitForURL(/github/, { timeout: 4000, waitUntil: 'commit' }).then(() => p.url(), () => p.evaluate(() => location.href).catch(() => '')) : p.url(); await p.close(); return u; });
  const asked = []; await b.context().route(/^https:\/\/github\.com/, (x) => { asked.push(x.request().url()); return x.fulfill({ contentType: 'text/html', body: '<p>GitHub</p>' }); });
  await tab(async () => { if (phone) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at2] }); await b.waitForTimeout(600); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else { await b.mouse.move(at2.x, at2.y); await b.mouse.down(); await b.waitForTimeout(600); await b.mouse.up(); } });
  check(asked.at(-1)?.toLowerCase() === tide.url.toLowerCase() && !(await page.count()), 'held: GitHub, and nothing here moves'); await tab(() => itself.click()); check(/own-code$/.test(asked.at(-1)), 'its own code: GitHub at a press');
  if (!(await names.count())) await open.click(); await names.first().click(); await page.waitFor(); const is = page.locator('.lib-is'); await is.waitFor(); check((await page.locator('.lib-who').count()) === 0, 'a mark beside the name'); await is.click(); await b.waitForTimeout(400); check(/Maintainer on GitHub/.test(await page.locator('.lib-who').textContent()), 'and who runs it, at a press'); await ben.shot('steward');
  check(!ben.errors.filter((e) => !/sandboxed/.test(e)).length, `no error in the app ${ben.errors}`); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ben.shot('failed'); await t.done(); process.exit(1); }
