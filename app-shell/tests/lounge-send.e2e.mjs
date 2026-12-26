// One press sends a work to the Lounge as its maker sees it (web/src/lounge-send.ts): nothing is asked, and no message lies over the
// work. The mark on the rail says it went. On a phone and at a desk, in a real browser on the real worker (tests/two.mjs).
//   vite build && node tests/lounge-send.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { BASE, sql, store, ana, ben, connect, put, done } = await two(8843);
try {
  for (const p of [ana, ben]) {
    // The two put up works of their own: tiffin takes one work from one person.
    const at = p.app.viewportSize().width >= 720 ? 'a desk' : 'a phone', [HARBOUR, MEADOW, WEEK] = p === ana ? ['Harbour', 'Meadow', 'My week'] : ['Lagoon', 'Orchard', 'My month']; connect(p);
    const rail = (name) => p.app.locator('.app .rail').getByRole('button', { name }), notices = () => p.app.locator('.notice').allInnerTexts();
    /** Nothing is told in the time a message takes to come and be read. */
    const quiet = async (m) => { const seen = []; for (let i = 0; i < 12; i++) { seen.push(...await notices()); await p.app.waitForTimeout(150); } check(!seen.length, `${at}: ${m}${seen.length ? `, but: ${seen[0].replaceAll('\n', ' / ')}` : ''}`); };
    /** tiffin's browser is not here: a page that has passed its check, and a change of it that has too. */
    const passed = (id) => sql(`DELETE FROM page_checks WHERE page_id = '${id}'; INSERT INTO page_meta (page_id, source, gate, at) VALUES ('${id}', 'person', '{\\"g2\\":\\"pass\\"}', 1) ON CONFLICT(page_id) DO UPDATE SET gate = excluded.gate, unchecked = NULL;`);
    const changed = async (id, html, words) => { const says = await p.ai('update_page', { id, html, change_description: words }), held = (await p.j(`/api/pages/${id}/asks`)).held; check(Boolean(held), `${at}: a change waits for them${held ? '' : ': ' + says}`); store(`next/${id}/${held.change}/look.json`, { looked: true, passed: true, gates: { g1: 'pass', g2: 'pass', g3: 'pass', g4: 'pass', g5: 'pass', says: [], at: 1 } }); };
    const inLounge = async (id) => (await p.j('/api/feed?tab=lounge')).pages.some((x) => x.id === id), other = p === ana ? ben : ana, front = async (id) => { await other.play(id); return (await other.stage()).name; };
    const page = await put(p, HARBOUR, work(HARBOUR, '#1F4B5A', '#F4EBDD')); passed(page);
    // An AI of theirs changes it, and they alone see the change.
    await changed(page, work(`${HARBOUR} at dusk`, '#3A2440', '#F4EBDD'), 'Dusk');
    await p.play(page); await until(async () => (await p.stage())?.name === `${HARBOUR} at dusk`, 'the change on their stage');
    // Where their yes to the change does not get through, nothing goes: not the earlier one either.
    await p.back(); await p.app.route(`**/api/pages/${page}/change`, (r) => r.abort()); await rail('Send to the Lounge').click(); await p.app.locator('.notice', { hasText: 'That did not go through' }).waitFor({ timeout: 6000 });
    await p.app.waitForTimeout(800); check(!(await inLounge(page)), `${at}: the change not kept, nothing went`); await p.app.unroute(`**/api/pages/${page}/change`); await until(async () => !(await notices()).length, 'the message is gone');
    await rail('Send to the Lounge').click(); await p.app.waitForTimeout(600); await p.shot('1-sent');
    await quiet('sent, nothing is told or asked');
    await until(() => inLounge(page), 'it is in the Lounge'); await rail('In the Lounge').waitFor({ timeout: 4000 });
    const left = (await p.j(`/api/pages/${page}/asks`)).held, there = await front(page); check(!left && there === `${HARBOUR} at dusk`, `${at}: and it is there as they saw it, for someone else: ${there}`);
    // Turned to the one before, that is what they send, and the change still waits.
    const two_ = await put(p, MEADOW, work(MEADOW, '#2F5D3A', '#F4EBDD')); passed(two_);
    await changed(two_, work(`${MEADOW} in snow`, '#DDE6EA', '#1c1c1e'), 'Snow');
    await p.play(two_); await until(async () => (await p.stage())?.name === `${MEADOW} in snow`, 'the change'); await p.back(); await p.press('Before'); await until(async () => (await p.stage())?.name === MEADOW, 'the one before');
    await rail('Send to the Lounge').click(); await until(() => inLounge(two_), 'it is in the Lounge'); await quiet('the earlier one sent, nothing is asked either');
    const waits = (await p.j(`/api/pages/${two_}/asks`)).held, plays = await front(two_); check(Boolean(waits) && plays === MEADOW, `${at}: the earlier one went, and the change waits on: ${plays}`);
    // Kept in Mine for what may be in it: nobody is asked as the app opens, and one press sends it.
    const own = await put(p, WEEK, work(WEEK, '#6B2E2E', '#F4EBDD')); passed(own); sql(`INSERT INTO lounge_auto (page_id, state, due_at, kinds, at) VALUES ('${own}', 'asks', NULL, '[\\"name\\"]', 1);`);
    await p.app.goto(BASE + '/'); await until(() => p.app.locator('.app').count(), 'the app'); await p.app.waitForTimeout(1500); await p.shot('2-opened'); await quiet('the app opened, nothing is asked of what stays in Mine');
    await p.play(own); await p.back(); await rail(/^Kept in Mine/).click(); await quiet('sent from there, nothing is asked'); check(await inLounge(own), `${at}: one press, and it is in the Lounge`);
    // On its way there by itself, and opened by its link: it is told once they are done watching, not over the work.
    const goes = await put(p, `${HARBOUR} at noon`, work(`${HARBOUR} at noon`, '#C9712B', '#F4EBDD')); passed(goes); sql(`INSERT INTO lounge_auto (page_id, state, due_at, kinds, at) VALUES ('${goes}', 'goes', ${Date.now() + 600_000}, '[]', 1);`);
    await p.app.goto(`${BASE}/?p=${goes}`); await p.app.locator('.focus-exit').waitFor({ timeout: 12_000 }); await p.shot('3-by-its-link'); await quiet('opened by its link, a work on its way there plays with nothing over it');
    await p.app.locator('.focus-exit').click(); await p.app.locator('.notice', { hasText: 'Going to the Lounge' }).waitFor({ timeout: 6000 }); check(true, `${at}: it is told as they come away from it, with what stops it`); await p.shot('4-told');
  }
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
