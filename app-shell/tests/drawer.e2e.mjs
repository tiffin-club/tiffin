// The drawer and the Lounge of one kind, on a phone and at a desk, on the real worker (tests/two.mjs): what is in it is what was said of the
// works, a kind holds no other work, and what was looked at stands where it was when the drawer goes.
//   vite build && node tests/drawer.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, work } from './two.mjs';

const { BASE, ana, ben, sql, connect, put, done } = await two(8846);
const HUES = ['#C8452E', '#2E6FC8', '#2E9B6B', '#8F5AC8', '#C89B2E', '#2EA6B8', '#B83A78', '#5A6B2E', '#3A3AB8', '#B8662E'];
const SAID = [['vfx'], ['puzzle game'], ['architecture'], ['motion graphics'], ['vfx'], ['3d game'], ['건축'], ['architecture'], ['games'], ['chess']];
try {
  const ids = [];
  for (let i = 0; i < 10; i++) {
    const id = await put(i % 2 ? ben : ana, `Work ${i + 1}`, work(`Work ${i + 1}`, HUES[i], '#fff')); ids.push(id);
    sql(`UPDATE pages SET lounge_at = ${Date.now() - i * 6e4}, link_gen = 1, feat = json_set(COALESCE(feat, '{}'), '$.tags', json_array('${SAID[i].join("','")}'), '$.cat', '${i === 9 ? 'games' : 'culture'}') WHERE id = '${id}'`);
    if (i > 7) sql(`INSERT INTO page_open_sources (page_id, url, name, license, pos, at) VALUES ('${id}', 'https://github.com/d3/d3', 'd3', 'ISC', 0, 1)`);
  }
  sql(`INSERT INTO marks (page_id, person_id, kind, at) SELECT '${ids[1]}', id, 'favorite', 1 FROM people WHERE email = '${ana.email}'`);
  const of = (k) => ids.filter((_, i) => ({ vfx: [0, 4], games: [1, 5, 8], architecture: [2, 6, 7], motion: [3], opensource: [8, 9] })[k].includes(i));
  for (const [p, name] of [[ana, 'phone'], [ben, 'desk']]) {
    const { app } = p, open = app.locator('.menu'), box = app.locator('.drawer'), wait = (ms) => app.waitForTimeout(ms); connect(p);
    await app.goto(BASE + '/'); await app.locator('.work .card').first().waitFor({ timeout: 12_000 }); await wait(1500); await p.shot('lounge');
    const [m, bar] = await app.evaluate(() => ['.menu', '.tabs'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }));
    if (name === 'phone') check(m.join() === '71,760,52,56' && bar.join() === '71,760,248,56', `phone: the button is the first place of the bar ${m} | ${bar}`);
    else check(m[2] === m[3] && m[1] === bar[1] && m[2] === (app.viewportSize().width < 1200 ? 48 : 56), `desk: the button is round and on the line of the bar ${m} | ${bar}`);
    const ground = await app.evaluate(() => getComputedStyle(document.querySelector('.face[data-on]')).backgroundColor);
    const top = await app.locator('.header .end > *').evaluateAll((l) => l.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute('aria-label'), Math.round(Math.min(r.width, r.height)), e.getAttribute('href')]; }));
    check(top.map((t) => t[0]).join() === (name === 'phone' ? 'You' : 'tiffin on GitHub,You') && top.every((t) => t[1] >= 44), `${name}: at the top right ${JSON.stringify(top)}`);
    const at = () => app.evaluate(() => { const l = document.querySelector('.strip'); return [l.scrollTop, document.querySelector('.work .card').dataset.page]; });
    await app.locator('.strip').evaluate((l) => l.scrollTo(0, 420)); await wait(400); const was = await at();
    check((await box.getAttribute('inert')) !== null, `${name}: put away, nothing in it is reached`);
    await open.click(); await wait(700); await p.shot('drawer');
    const kinds = await box.locator('.drawer-kinds button').evaluateAll((l) => l.map((b) => [b.dataset.kind, b.textContent])), cut = await box.evaluate((e) => [...e.querySelectorAll('b')].filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent));
    check(kinds.map((k) => k.join()).join(' ') === 'vfx,VFX games,Games architecture,Architecture motion,Motion graphics opensource,Open source', `${name}: the kinds that hold a work, in their order, with their names ${JSON.stringify(kinds)}`);
    check(cut.length === 0, `${name}: no word is cut ${cut}`);
    const w = await box.boundingBox(), W = app.viewportSize().width; check(Math.round(w.width) === Math.min(360, W - 56) && w.x === 0, `${name}: ${w.width} wide`);
    check((await box.locator('.drawer-channels b').allTextContents()).includes('d3'), `${name}: a project's page stands in it`);
    // Away by the hand, by what is beside it and by Escape: what was looked at is where it was.
    const y = w.y + 200, drag = async (d, ms) => { await app.mouse.move(250, y); await app.mouse.down(); for (let i = 1; i <= 6; i++) { await app.mouse.move(250 + d * i / 6, y); await wait(ms / 6); } await app.mouse.up(); await wait(600); };
    await drag(-60, 700); check(await box.getAttribute('data-on') !== null, `${name}: a little way, slowly, it comes back`);
    await drag(-150, 700); check(await box.getAttribute('data-on') === null && (await at()).join() === was.join(), `${name}: past its mark it goes, and the Lounge is where it was`);
    await open.click(); await wait(500); await app.mouse.click(W - 20, 400); await wait(500); check(await box.getAttribute('data-on') === null && !(await app.locator('.app[data-focus], .app[data-view], .app[data-reel]').count()), `${name}: a press beside it puts it away, and opens nothing`);
    await open.click(); await wait(500); await app.keyboard.press('Escape'); await wait(500); check(await box.getAttribute('data-on') === null && (await at()).join() === was.join(), `${name}: and Escape`);
    // One kind.
    await open.click(); await wait(500); await box.locator('[data-kind=architecture]').click(); await wait(1500); await p.shot('kind');
    const works = () => app.locator('.work .card').evaluateAll((l) => [...new Set(l.map((c) => c.dataset.page))]);
    check((await works()).every((id) => of('architecture').includes(id)) && (await works()).length === 3 && (await at())[0] === 0, `${name}: the Lounge is that kind alone, from its top ${(await works()).length}`);
    check((await app.locator('.kind-name').textContent()) === 'Architecture' && !(await app.locator('.header:not([data-rides]) .mark').count()), `${name}: its name stands for the mark`);
    await app.locator('.kind-name').click(); await wait(500); check((await box.locator('.drawer-kinds [aria-current]').getAttribute('data-kind')) === 'architecture', `${name}: its name opens the drawer, at it`);
    await box.locator('[data-kind=games]').click(); await wait(1200); check((await works()).every((id) => of('games').includes(id)), `${name}: and straight into another; a work filed under games by its title alone is not one`);
    // A work of it, and the next one: still of it.
    await app.locator('.lead-play').first().click(); await app.locator('.focus-exit').waitFor({ timeout: 12_000 }); await wait(900); await app.keyboard.press('ArrowDown'); await wait(2600);
    const next = await app.evaluate(() => document.querySelector('.reel [data-page][data-on], .reel [data-at] [data-page]')?.dataset.page ?? null); if (next) check(of('games').includes(next), `${name}: the next work is of the kind`);
    if (p === ben) { await app.keyboard.press('ArrowDown'); await wait(2600); } // Their own are not in Played: the third is Ana's.
    for (let i = 0; i < 3 && await app.locator('.app[data-focus], .app[data-reel], .app[data-view]').count(); i++) { await app.keyboard.press('Escape'); await wait(900); }
    check(await app.locator('.kind-name').count() === 1, `${name}: back from it, the kind is still there`);
    check((await app.evaluate(() => getComputedStyle(document.querySelector('.face[data-on]')).backgroundColor)) === ground, `${name}: and the ground is the Lounge's own, not the work's`);
    if (name === 'phone') await app.goBack(); else await app.locator('.kind-back').click();
    await wait(900); check(await app.locator('.kind-name').count() === 0 && (await works()).length > 5, `${name}: back again, all of the Lounge`);
    await open.click(); await wait(500); await box.locator('[data-kind=vfx]').click(); await wait(900); await app.locator('.tabs button', { hasText: 'Lounge' }).click(); await wait(700); check(await app.locator('.kind-name').count() === 0, `${name}: the Lounge pressed again is all of it`);
    // What else is in it.
    await open.click(); await wait(500); await box.locator('.drawer-find').click(); check(await app.evaluate(() => document.activeElement?.matches('.index-find input')), `${name}: Search has the cursor at once`); await wait(400);
    await app.locator('.index-back').click(); await wait(500); check(await app.locator('.index').count() === 0, `${name}: and Back is the Lounge`);
    await app.locator('.tabs button', { hasText: 'Mine' }).click(); await wait(1200); await p.shot('mine'); await open.click(); await wait(500); await box.locator('.drawer-find').click(); await wait(300);
    check((await app.locator('.index-which [aria-pressed=true]').textContent()) === 'Mine', `${name}: from Mine it looks in Mine first`); await app.locator('.index-back').click(); await wait(400); await app.locator('.tabs button', { hasText: 'Lounge' }).click(); await wait(900);
    if (p === ana) { await open.click(); await wait(500); check(await box.locator('h3:has-text("Saved") + .drawer-group button').count() === 1, 'phone: what was saved stands in it'); await app.locator('.drawer-find').click(); await wait(400); await app.locator('.index-which button', { hasText: 'Saved' }).click(); await wait(400); check((await app.locator('.index-which [aria-pressed=true]').textContent()) === 'Saved', 'phone: and Saved opens on them'); await app.locator('.index-back').click(); await wait(400); }
    // What they played, and their settings. Nothing came back to them here: no News (tests/news.e2e.mjs has it come).
    await open.click(); await wait(500); check(await box.locator('[data-news]').count() === 0, `${name}: nothing came back, no News`);
    const seen = box.locator('h3', { hasText: 'Played' }); check(await seen.count() === 1, `${name}: what was played stands in it`); await box.locator('.drawer-find').click(); await wait(400); await app.locator('.index-which button', { hasText: 'Played' }).click(); await wait(400); check((await app.locator('.index-which [aria-pressed=true]').textContent()) === 'Played' && await app.locator('.index-pic').count() > 0, `${name}: and Played opens on all of it`); await app.locator('.index-back').click(); await wait(400);
    await open.click(); await wait(500); await box.getByRole('button', { name: 'Settings' }).click(); await app.getByRole('heading', { name: 'Your AIs' }).first().waitFor({ timeout: 6000 }).catch(() => undefined); await p.shot('settings'); check(await app.locator('.pf').first().isVisible(), `${name}: Settings are theirs`); await app.keyboard.press('Escape'); await wait(700);
    await open.click(); await wait(500); await box.locator('.drawer-channels button', { hasText: 'd3' }).click(); await app.locator('.maker').waitFor({ timeout: 6000 }); check(true, `${name}: a project's page opens from it`); await app.locator('.maker-close').click(); await wait(500);
    await open.click(); await wait(500); await box.locator('.drawer-new').click(); await wait(900); check(await app.locator('.curtain[data-stage=open], .curtain').first().isVisible(), `${name}: New has the curtain down`); await p.shot('new');
    await app.keyboard.press('Escape'); await wait(900); await app.locator('.work-counts [aria-label=Comments]').first().click(); await app.locator('.comments').waitFor({ timeout: 6000 }); check(true, `${name}: what is said of a work opens from its card`); await p.shot('comments');
    check(p.errors.length === 0, `${name}: no error on the page ${p.errors.join(' | ')}`);
  }
  // Logged out, what they played is not left on the device.
  { const { app } = ana; await app.goto(BASE + '/'); await app.locator('.work .card').first().waitFor({ timeout: 12_000 }); await app.waitForTimeout(1500); await app.locator('.menu').click(); await app.waitForTimeout(500); check(await app.locator('.drawer h3', { hasText: 'Played' }).count() === 1, 'opened again, what was played is still there');
    await app.locator('.drawer-set').click(); await app.waitForTimeout(700); await app.locator('.pf').getByText('Log out').first().click(); await app.waitForTimeout(2500); check(await app.locator('.drawer h3', { hasText: 'Played' }).count() === 0 && await app.evaluate(() => localStorage.getItem('tiffin.played') === '{}' && localStorage.getItem('tiffin.today.read') === '{}'), 'logged out, it is gone from the device'); }
  // With no account: the drawer and New are there all the same.
  const out = await ana.app.context().browser().newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'dark' }), q = await out.newPage(); await q.goto(BASE + '/'); await q.locator('.work .card').first().waitFor({ timeout: 12_000 }); await q.waitForTimeout(1200); if (await q.locator('.signin').count()) await q.keyboard.press('Escape'); await q.waitForTimeout(500);
  await q.locator('.menu').click(); await q.waitForTimeout(600); check(await q.locator('.drawer-kinds button').count() === 5 && !(await q.locator('.drawer h3', { hasText: 'Saved' }).count()), 'signed out: the kinds, and nothing saved'); await q.locator('.drawer-new').click(); await q.locator('.curtain[data-state=open]').waitFor({ timeout: 5000 }); check(true, 'signed out: New has the curtain down'); await out.close();
} finally { await done(); }
