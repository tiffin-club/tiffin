// What was said before the sign-in comes back as a new version, the work set back with its buttons beside it (12-29: a picture of what it was lay on Share). Every
// button there takes its own press, on every size of screen; what it was is under the work, and over it once the work has the screen.
//   node tests/came-share.e2e.mjs        (SHOTS=<dir> to keep screenshots, ONLY=<ana or ben> for the phone or the desk)
import { check, two, until, work } from './two.mjs';
const t = await two(8883), { ana, ben, sql, connect, put, front } = t;
const PHONES = [[390, 700], [375, 667], [390, 844], [402, 874], [440, 956], [669, 951]], DESKS = [[1280, 800], [1440, 900]];
try {
  connect(ana); connect(ben);
  const theirs = {}; for (const [who, title] of [[ana, 'Paper boats'], [ben, 'Night harbour']]) { const id = theirs[who.name] = await put(who, title, work(title, '#10243A', '#F3E9D2')); await who.j(`/api/pages/${id}/remixable`, 'POST', { on: true }); sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${id}'`); }
  for (const [who, of, sizes] of [[ana, ben, PHONES], [ben, ana, DESKS]].filter(([p]) => !process.env.ONLY || p.name === process.env.ONLY)) {
    const { app } = who, first = app.viewportSize(), own = await put(who, 'Kiln', work('Kiln', '#6a3322', '#fff'));
    /** Said signed out, and in: the work comes back with it (App.tsx, `heldAsk`), and their AI makes it. */
    const said = async (page, words) => { /* Put there with no app open: one that is would take it up, and lose it as the address changes. */ await app.goto(t.BASE + '/manifest.webmanifest'); await app.evaluate((h) => sessionStorage.setItem('tiffin.ask', JSON.stringify({ ...h, key: null, at: Date.now() })), { page, words }); await app.goto(`${t.BASE}/?p=${page}`); const a = await until(async () => (await who.j(`/api/pages/${page}/asks`))?.mine?.find((x) => x.words === words), 'the words kept'); await who.ai('take_ask', { id: a.id }); return a.id; };
    /** Every button of the app that is seen, and whether a press in its middle is its own. */
    const presses = () => app.evaluate(() => [...document.querySelectorAll('.app :is(.rail, .place, .focus-ask, .came-tell) :is(button, a), .app :is(button, a):is(.held, .focus-say, .came-was, .came-tell)')].filter((b) => b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && getComputedStyle(b).pointerEvents !== 'none').map((b) => { const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { n: b.getAttribute('aria-label') || b.textContent, own: b.contains(at), by: at?.closest('button, [role=group]')?.getAttribute('aria-label') ?? at?.className ?? null, w: Math.round(r.width) }; }).filter((b) => b.w));
    const clear = async (what, must) => { let got; try { await until(async () => (got = await presses()).every((b) => b.own) && must.every((m) => got.some((b) => m.test(b.n))), what, 4000); } catch { /* said below */ } const off = got.filter((b) => !b.own); check(!off.length, `${who.name}, ${what}: every button takes its own press${off.length ? ' ' + JSON.stringify(off) : ` (${got.length})`}`); for (const m of must) check(got.some((b) => m.test(b.n)), `${who.name}, ${what}: ${m} is there ${got.some((b) => m.test(b.n)) ? '' : JSON.stringify(got.map((b) => b.n))}`); return got; };
    for (const [what, page, lounge] of [['a spin-off', theirs[of.name], /Lounge/], ['a change of their own', own, /Lounge/]]) {
      const ask = await said(page, `Make it dusk, ${what}`), html = work('At dusk', '#C9603C', '#fff'), more = { ask, html, ...await front(html), change_description: 'The light goes down' };
      const fresh = { subject: 'At dusk', title: 'At dusk', ...more }; if (page !== own) await who.ai('preview_page', fresh); const got = page === own ? await who.ai('update_page', { id: page, ...more }) : await who.ai('publish_page', fresh), made = page === own ? page : /id: (pg_[a-z0-9]+)/.exec(got)?.[1]; check(made, `${who.name}: ${what} is made ${made ? '' : got}`);
      await until(async () => { const s = await who.stage(); return s?.id === made && s.name === 'At dusk'; }, 'it on the stage', 25_000); await app.waitForTimeout(900);
      // Another's work, spun off, comes to the work set back. A work that was theirs may have the screen by then.
      const back = await app.locator('.app[data-back]').count() === 1; check(back || page === own, `${who.name}: ${what} comes ${back ? 'to the work set back' : 'over the whole screen'}`);
      if (back) for (const [width, height] of sizes) {
        await app.setViewportSize({ width, height }); await app.waitForTimeout(500); const on = `${what}, set back at ${width} by ${height}`, all = await clear(on, [/^Share$/, lounge, /^(Before|After)$/]);
        check(all.filter((b) => /^(Before|After)$/.test(b.n)).length === 1, `${who.name}, ${on}: what it was is there once`); await who.shot(`${what.split(' ').at(-1)}-back-${width}x${height}`);
      }
      // The work has the screen again: what it was stands over its corner, and nothing lies on anything there either.
      if (back) { await app.locator('.back-to').click(); await app.locator('.app:not([data-back])').waitFor(); await app.waitForTimeout(700); }
      for (const [width, height] of sizes) { await app.setViewportSize({ width, height }); await app.waitForTimeout(500); await clear(`${what}, over the whole screen at ${width} by ${height}`, [/^Before$/, /^Back$/, /^Pause$/]); await who.shot(`${what.split(' ').at(-1)}-whole-${width}x${height}`); }
      await app.setViewportSize(first);
    }
  }
  check(![ana, ben].flatMap((x) => x.errors).filter((e) => !/sandboxed/.test(e)).length, 'no error in the app'); await t.done(); process.exit(0);
} catch (e) { console.error(e); await ana.shot('failed'); await ben.shot('failed'); await t.done(); process.exit(1); }
