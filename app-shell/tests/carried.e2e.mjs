// A request carried by a line with nobody signed in (src/carried/carried.ts), step by step on the real worker: node tests/carried.e2e.mjs
// One line an expectation; the last line counts them.
import { world, HOUSE, night, until } from './carried.world.mjs';
 const w = await world(Number(process.env.PORT ?? 8872)); let ok = 0, bad = 0;
const is = (n, a, b) => { const y = typeof b === 'function' ? b(a) : JSON.stringify(a) === JSON.stringify(b); y ? ok++ : bad++; console.log((y ? 'ok   ' : 'FAIL ') + n + (y ? '' : '  got ' + JSON.stringify(a)?.slice(0, 500))); };
const shape = (r) => [r.s, r.j?.error ?? r.j?.ok ?? null], codeOf = (r) => '/c/' + r.j.code;
const count = (id) => w.rows('SELECT id FROM pages WHERE remixed_from = ?', id).length;
const scan = (who) => { const hit = []; for (const { name } of w.rows("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")) for (const c of w.rows(`SELECT name FROM pragma_table_info('${name}')`)) { const n = w.row(`SELECT COUNT(*) AS n FROM "${name}" WHERE CAST("${c.name}" AS TEXT) LIKE ?`, '%' + who + '%').n; if (n) hit.push(`${name}.${c.name}:${n}`); } return hit; };
try {
  const calm = () => w.run("DELETE FROM spend WHERE key LIKE 'visit:%' OR key LIKE 'askpage:%'"); const id = await w.put(w.ben, 'Little house', HOUSE); await w.openTo(id); const k = (await w.ben.j(`/api/pages/${id}/link`, 'POST', { next: true })).key;
  const say = (v, words = 'A night full of stars', more = {}) => v.go('/api/carried', 'POST', { page: id, k, words, app: 'Claude', ...more });
  // 1. The way through.
  const v = w.visitor(), a = await say(v); is('a guest says it and gets a line', [a.s, /^[2-9A-Z]{4}(-[2-9A-Z]{4}){2}$/.test(a.j?.code ?? '')], [200, true]); console.log('     line:', JSON.stringify(a.j.line));
  is('it waits', (await v.go('/api/carried')).j.asks.map((x) => [x.state, x.app, x.words]), [['out', 'Claude', 'A night full of stars']]);
  const brief = await w.ai(codeOf(a)); is('the brief is text with their words', [brief.s, /They said: "A night full of stars"/.test(brief.t)], [200, true]);
  is('reading the brief takes nothing (a link preview)', (await v.go('/api/carried')).j.asks[0].state, 'out');
  const src = await w.ai(codeOf(a) + '/page.html'); is('the work, word for word', [src.s, src.t.length, src.t.includes('id="house"')], [200, src.t.length, true]);
  is('now it is taken', (await v.go('/api/carried')).j.asks[0].state, 'taken');
  // The files it names, by the names it has them by: a picture as a picture, which runs nothing at this address, and nothing of the app's in the place of one that is not there.
  const file = async (c, name) => { const r = await fetch(w.BASE + c + '/assets/' + name, { redirect: 'manual' }); return { s: r.status, type: r.headers.get('content-type'), csp: r.headers.get('content-security-policy'), sniff: r.headers.get('x-content-type-options'), n: (await r.arrayBuffer()).byteLength }; };
  is('a file of the work, by the name the work has it by', await file(codeOf(a), 'front.jpg'), (f) => f.s === 200 && /^image\//.test(f.type) && f.n > 100 && /^sandbox/.test(f.csp) && f.sniff === 'nosniff');
  is('one it has not', (await file(codeOf(a), 'none.png')).s, 404); is('and nothing beside them', [(await file(codeOf(a), '..%2Findex.html')).s, (await file(codeOf(a), '%2e%2e%2fsent.html')).s], [404, 404]); is('nor by a code never made', (await file('/c/2222-2222-222B', 'front.jpg')).s, (x) => x === 404 || x === 400);
  is('it is told how to open one', brief.t, (x) => x.includes(`/assets/`) && /To look at one/.test(x));
  // 2. Refused, and sent again.
  is('the same work back is no version', shape(await w.ai(codeOf(a), 'POST', src.t)), [422, 'NOT_YET']);
  const leak = await w.ai(codeOf(a), 'POST', night(src.t).replace('</body>', '<script>const k="sk-' + 'ant-api03-' + 'A1b2C3d4'.repeat(12) + '"</script></body>')); is('the real gate refuses, and says why', [leak.s, leak.j?.error, (leak.j?.problems ?? '').length > 20], [422, 'NOT_YET', true]); console.log('     said:', (leak.j?.problems ?? leak.t).slice(0, 220).replace(/\n/g, ' '));
  const html = night(src.t, 'v2'), up = await w.ai(codeOf(a), 'POST', html); is('sent again, it is a version', shape(up), [200, true]); if (up.s !== 200) console.log(up.t.slice(0, 600));
  const st = (await v.go('/api/carried')).j.asks[0]; is('the visit is told', [st.state, /^pg_/.test(st.made?.page ?? ''), st.made?.kept], ['made', true, false]);
  const made = st.made.page, opens = async (at) => [(await at.go(`/play/${made}`)).s, (await at.go(`/api/pages/${made}`)).s, (await at.go(`/api/pages/${made}/words`)).s]; is('it plays in their browser', await opens(v), [200, 200, 200]); is('and in no other', await opens(w.visitor()), [404, 403, 404]);
  is('it has no link yet', [w.row('SELECT link_gen AS g FROM pages WHERE id = ?', made).g < 1, (await v.go(`/api/pages/${made}/link`, 'POST', { open: true })).s], [true, 401]);
  is('a spin-off of the work, from its version', w.row('SELECT remixed_from, remixed_version, lounge_at, made_app FROM pages WHERE id = ?', made), (r) => r.remixed_from === id && r.remixed_version === 1 && r.lounge_at === null);
  is('it does not go to the Lounge by itself', w.row('SELECT state FROM lounge_auto WHERE page_id = ?', made) ?? null, null);
  is('its files came along', (await w.rows('SELECT files FROM page_versions WHERE page_id = ?', made)).map((x) => Object.keys(JSON.parse(x.files))), (f) => f[0]?.includes('front.jpg'));
  // What a guest said and made is theirs: its maker and anybody else signed in read nothing of it, while it is made or after.
  const guest = w.row('SELECT made_by AS x FROM pages WHERE id = ?', made).x, others = async (words) => { const hit = []; for (const [who, at] of [['maker', w.ben], ['other', w.ana]]) for (const p of [`/api/pages/${id}`, `/api/pages/${id}/asks?k=${k}`, `/api/pages/${id}/line?k=${k}`, `/api/pages/${id}/comments?k=${k}`, '/api/feed', '/api/tracks', '/api/mine/tiffins', '/api/asks', '/api/notices', '/api/lines']) { const r = await at.j(p).catch(() => null), t = JSON.stringify(r ?? ''); if (t.includes(made) || t.includes(guest) || t.includes(words) || (r?.beside ?? []).length) hit.push(who + ' ' + p.split('?')[0].replace(id, ':id')); } return hit; };
  is('nobody else reads what the guest said or made', await others('A night full of stars'), []);
  const g0 = w.visitor(), q0 = await say(g0, 'Being made now'); await w.ai(codeOf(q0) + '/page.html'); is('nor sees somebody at it while their AI works', await others('Being made now'), []);
  // 3. Once.
  is('the same again (its answer was lost): the same answer', [(await w.ai(codeOf(a), 'POST', html)).j, count(id)], (x) => x[0]?.again === true && x[1] === 1);
  const versions = () => w.row('SELECT MAX(version) AS v FROM page_versions WHERE page_id = ?', made).v;
  is('they ask that AI for more, and it reads its own version', (await w.ai(codeOf(a) + '/page.html')).t, (x) => x.includes('v2')); is('and is told so', (await w.ai(codeOf(a))).t, (x) => /A version of yours is up already/.test(x));
  const more = await w.ai(codeOf(a), 'POST', night(src.t, 'v3')); if (more.s !== 200) console.log(more.t.slice(0, 900));
  is('sent by the same line, it is the same work a version on', [shape(more), count(id), versions(), (await v.go(`/play/${made}`)).t.includes('v3')], [[200, true], 1, 2, true]);
  calm();
  // 4. Two AIs at once.
  const v2 = w.visitor(), b = await say(v2, 'Snow'); await w.ai(codeOf(b) + '/page.html'); const both = await Promise.all([1, 2].map((n) => w.ai(codeOf(b), 'POST', night(src.t, 'race' + n)))); is('two at once: one work, and the other is told to wait or is its next version', [both.map((x) => x.s === 200 || x.j?.error === 'BUSY'), count(id)], [[true, true], 2]);
  // 5. Time.
  const v3 = w.visitor(), c = await say(v3, 'Rain'); const age = (visitAsk, ms) => { const key = JSON.parse(w.row('SELECT value FROM held WHERE key = ?', 'carries:' + visitAsk).value), val = JSON.parse(w.row('SELECT value FROM held WHERE key = ?', key).value); w.run('UPDATE held SET value = ? WHERE key = ?', JSON.stringify({ ...val, until: val.until && val.until - ms }), key); };
  age(c.j.ask, 6 * 60e3); is('five minutes and nobody took it', [shape(await w.ai(codeOf(c))), (await v3.go('/api/carried')).j.asks[0].state], [[410, 'EXPIRED'], 'expired']);
  const c2 = await v3.go('/api/carried/again', 'POST', { ask: c.j.ask, app: 'ChatGPT' }); is('a new code: the old one opens nothing', [c2.s, shape(await w.ai(codeOf(c)))], [200, [404, 'UNKNOWN']]);
  await w.ai(codeOf(c2) + '/page.html'); age(c.j.ask, 60 * 60e3); is('taken in time, it may be sent an hour later', shape(await w.ai(codeOf(c2), 'POST', night(src.t, 'late'))), [200, true]);
  calm();
  // 6. The code is only a way in and out of one version.
  const t = w.visitor(), p = await t.signIn(); is('another account, with the code alone, keeps nothing', [(await t.go('/api/carried/keep', 'POST', { code: a.j.code })).j, w.row('SELECT made_by FROM pages WHERE id = ?', made).made_by.slice(0, 2)], [{ kept: [] }, 'v_']);
  is('nobody signed in: keep asks for a sign-in', shape(await v.go('/api/carried/keep', 'POST', {})), [401, 'SIGN_IN']); is('a slip of the code', shape(await w.ai('/c/' + a.j.code.slice(0, -1) + (a.j.code.endsWith('A') ? 'B' : 'A'))), [400, 'MISCOPIED']); is('a code never made', shape(await w.ai('/c/2222-2222-222B')), (x) => x[0] >= 400);
  is('without the app\'s own header nothing is said', (await v.go('/api/carried', 'POST', { page: id, k, words: 'x' }, { 'x-tiffin': '' })).s, 403); is('without the link\'s key the work is not there', shape(await w.visitor().go('/api/carried', 'POST', { page: id, words: 'x' })), [409, 'SHUT']);
  is('a visitor is nobody signed in', (await v.go('/api/me')).j.person, null);
  // 7. Said again over what came of it: the same work, a version on.
  const own = await v.go('/api/carried', 'POST', { page: made, words: 'And a moon', app: 'Claude' }); const s2 = own.j?.code ? await w.ai(codeOf(own) + '/page.html') : { s: 0, t: '' }; const up2 = own.j?.code ? await w.ai(codeOf(own), 'POST', s2.t.replace('</body>', '<i>moon</i></body>')) : own; is('more over their own version: the next version of it', [shape(up2), versions()], [[200, true], 3]); if (up2.s !== 200) console.log(up2.t.slice(0, 400));
  calm();
  // 8. Brought by hand.
  const v4 = w.visitor(), d = await say(v4, 'By hand'); is('the person puts the file in themselves', shape(await v4.go('/api/carried/file?ask=' + d.j.ask, 'POST', night(src.t, 'hand'), { 'content-type': 'text/html' })), [200, true]); is('not into somebody else\'s', shape(await v3.go('/api/carried/file?ask=' + d.j.ask, 'POST', night(src.t, 'x'), { 'content-type': 'text/html' })), [404, 'UNKNOWN']);
  // 9. Sign in to keep it: a new account, and one that has a tiffin of that name.
  const who = w.row('SELECT made_by AS x FROM pages WHERE id = ?', made).x; console.log('     holds before:', scan(who).join(' ')); const me = await v.signIn(), kept = await v.go('/api/carried/keep', 'POST', {}); is('kept by the account', [kept.s, kept.j.kept], [200, [made]]); is('nothing of the visitor is left anywhere', scan(who), []); is('it is in their Mine', JSON.stringify((await v.go('/api/mine/tiffins')).j), (x) => x.includes(made));
  const mk = (await v.go(`/api/pages/${made}/link`, 'POST', {})).j?.key; is('with a link from now on, which plays for anyone', [(await w.ai(`/play/${made}?k=${mk}`)).s, (await w.ai(`/play/${made}`)).s], [200, 404]); is('the line is over: a public work is not changed by a code in a chat', [shape(await w.ai(codeOf(a), 'POST', night(src.t, 'v9'))), shape(await w.ai(codeOf(a) + '/page.html')), versions()], [[409, 'USED'], [409, 'USED'], 3]);
  is('pressed again, nothing more', [(await v.go('/api/carried/keep', 'POST', {})).j, (await v.go('/api/carried')).j.asks[0].made.kept], [{ kept: [] }, true]);
  is('and theirs to say: said by them, asks and all', w.rows('SELECT DISTINCT person_id AS p FROM asks WHERE page_id = ? OR made_id = ?', made, made).length, 1);
  await v4.go('/api/me'); const j4 = v4.jar(); const v5 = t; v5.set({ ...v5.jar(), '__Host-tf_visit': j4['__Host-tf_visit'] }); const mineBefore = await v5.go('/api/pages', 'POST', { title: 'Mine', subject: 'Little house by night', html: night(src.t, 'own') }); const k5 = await v5.go('/api/carried/keep', 'POST', {}); is('an account with a tiffin of that name takes it in', [mineBefore.s, k5.s, k5.j?.kept?.length, w.rows("SELECT COUNT(*) AS n FROM tracks WHERE person_id = (SELECT id FROM people WHERE email = ?) GROUP BY key", p.email).map((x) => x.n)], [200, 200, 1, [1]]);
  calm();
  // 10. Shut by its maker after the line was given.
  const v6 = w.visitor(), e = await say(v6, 'Fog'); await w.openTo(id, false); is('its maker shut it: the AI is told', shape(await w.ai(codeOf(e) + '/page.html')), [409, 'SHUT']); is('and a guest may still say nothing to carry', shape(await say(w.visitor(), 'New')), [409, 'SHUT']); await w.openTo(id, true);
  const v7 = w.visitor(), f = await say(v7, 'Stop me'); await v7.go('/api/carried/stop', 'POST', { ask: f.j.ask }); is('let go by the person', shape(await w.ai(codeOf(f))), (x) => x[0] >= 404);
  // 11. One network, many visitors.
  calm(); const many = []; for (let i = 0; i < 8; i++) many.push((await say(w.visitor(), 'n' + i)).s); is('past six new visitors a minute from one network, the rest wait', many, [200, 200, 200, 200, 200, 200, 429, 429]); calm();
  // 12. Signed in while the AI is still at it: what it sends lands in the account.
  const v8 = w.visitor(), g = await say(v8, 'Aurora'); const s8 = await w.ai(codeOf(g) + '/page.html'); await v8.signIn(); const early = await v8.go('/api/carried/keep', 'POST', {}), late = await w.ai(codeOf(g), 'POST', night(s8.t, 'aurora')); const meId = w.row('SELECT person_id AS p, state, made_id FROM asks WHERE id = ?', g.j.ask); is('signed in meanwhile: the version lands in the account', [early.s, shape(late), meId.state, meId.p.slice(0, 2), w.row('SELECT made_by FROM pages WHERE id = ?', meId.made_id ?? '')?.made_by === meId.p], [200, [200, true], 'done', 'g_', true]);
  is('and their app shows it as theirs', JSON.stringify((await v8.go(`/api/pages/${id}/asks?k=${k}`)).j), (x) => x.includes(g.j.ask));
  // 13. Signed in from the start, with no AI connected: the same line, and what comes is theirs at once.
  calm(); const v9 = w.visitor(); await v9.signIn(); const i = await say(v9, 'A lantern'); await w.ai(codeOf(i) + '/page.html'); is('somebody signed in uses the same line', [i.s, shape(await w.ai(codeOf(i), 'POST', night(src.t, 'lantern')))], [200, [200, true]]); const i9 = (await v9.go('/api/carried')).j.asks[0]; is('it is theirs at once, with a link', [i9.made.kept, w.row('SELECT link_gen AS g, made_by AS p FROM pages WHERE id = ?', i9.made.page)], (x) => x[0] === true && x[1].g === 1 && x[1].p.startsWith('g_')); is('no visit was made for them', v9.jar()['__Host-tf_visit'] ?? null, null);
  // 14. More than a page holds, and more than a line may send.
  is('past what a page holds', shape(await w.ai(codeOf(i), 'POST', 'x'.repeat(20_000_001))), [413, 'TOO_BIG']);
  const v10 = w.visitor(), m = await say(v10, 'Too often'); w.run("UPDATE spend SET n = 40 WHERE key LIKE 'carry:%'"); await w.ai(codeOf(m), 'POST', 'x'); w.run("UPDATE spend SET n = 40 WHERE key LIKE 'carry:%'"); is('a line sends so many a day', shape(await w.ai(codeOf(m), 'POST', 'x')), [429, 'TOO_MANY']);
  // 15. In a real browser: it plays where they asked, the sign-in brings them back to it, and kept it is there with a link.
  calm(); w.run("DELETE FROM spend WHERE key LIKE 'carry:%'"); const ctx = await w.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), app = await ctx.newPage(); await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
  const post = (path, body) => app.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).json().catch(() => null), [path, body]);
  await app.goto(w.BASE + '/?p=' + id + '&k=' + k); const z = await post('/api/carried', { page: id, k, words: 'In a real browser', app: 'ChatGPT' }); await w.ai('/c/' + z.code, 'POST', night(src.t, 'real'));
  const drew = await app.evaluate(async () => (await (await fetch('/api/carried')).json()).asks[0].made.page), plays = async () => { await app.goto(w.BASE + '/?p=' + drew); return until(async () => { for (const f of app.frames()) if (f.url().includes('/play/' + drew) && await f.evaluate(() => Boolean(document.getElementById('house')) && document.body.innerHTML.includes('real')).catch(() => false)) return true; return false; }, 'the draft on the stage').catch(() => false); };
  is('the draft plays on the stage of the browser it was asked in', await plays(), true); await post('/auth/test', {}); await post('/api/age', { year: 1990 }); await post('/api/join', {}); is('signed in there, it still does, not kept yet', [await plays(), (await app.evaluate(async () => (await (await fetch('/api/carried')).json()).asks[0].made.kept))], [true, false]);
  is('kept, it plays as theirs', [(await post('/api/carried/keep', {})).kept, await plays(), w.row('SELECT link_gen AS g FROM pages WHERE id = ?', drew).g], [[drew], true, 1]); await ctx.close();
  // 16. Kept by the app's own Save, pressed signed out: it is in no Lounge, and is not said to be. (The app holds the work an address names among the Lounge's, to show it.)
  { const c16 = await w.browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), a16 = await c16.newPage(), at = (f, x) => a16.evaluate(f, x); await c16.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } });
    const send = (path, body) => at(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).json().catch(() => null), [path, body]);
    await a16.goto(w.BASE + '/?p=' + id + '&k=' + k); const y = await send('/api/carried', { page: id, k, words: 'And saved', app: 'ChatGPT' }); await w.ai('/c/' + y.code, 'POST', night(src.t, 'saved')); const made16 = await at(async () => (await (await fetch('/api/carried')).json()).asks[0].made.page);
    await a16.goto(w.BASE + '/?p=' + made16); await a16.locator('.focus-more').click(); await a16.getByRole('button', { name: 'Save', exact: true }).locator('visible=true').first().click(); await a16.getByRole('button', { name: 'Continue as a test person' }).waitFor();
    // As Google's answer brings them back: joining first, then where they were.
    await send('/auth/test?then=' + encodeURIComponent(`/?p=${made16}&mine=1`), {}); await a16.goto(w.BASE + '/?join=1');
    const room = a16.locator('.signin.room'); await room.getByRole('button', { name: 'Skip' }).click({ timeout: 20000 }); await room.getByRole('button', { name: 'Agree', exact: true }).click({ timeout: 20000 });
    const says = await until(() => at(() => [...document.querySelectorAll('.whr')].find((e) => e.getBoundingClientRect().width)?.getAttribute('aria-label') ?? null).catch(() => null), 'where it is, said over it', 30_000).catch(() => null);
    is('kept by the app\'s Save, it says where it is: in no Lounge', [w.row('SELECT made_by AS p, lounge_at AS l FROM pages WHERE id = ?', made16), says], (x) => x[0].p.startsWith('g_') && x[0].l === null && /^Held, not in the Lounge/.test(x[1] ?? ''));
    await c16.close(); }
} catch (e) { bad++; console.log('STOP', e.stack); } finally { console.log(`${ok} ok, ${bad} not`); await w.done(); process.exit(bad ? 1 : 0); }
