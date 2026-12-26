// The AIs a person has connected, at the foot of the work that plays (web/src/AskLine.tsx): each by its mark, whole where what is said
// reaches it by itself; a press on one, and what is said goes to it, with the work playing on. On a phone and at a desk at once, each with
// a page of their own, in a real browser on the real worker (tests/two.mjs).
//   vite build && node tests/ais.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { BASE, sql, ana, ben, connect, put, done } = await two(8834);
const NAMES = { c_2: 'ChatGPT', c_3: 'Aside', c_4: 'Gemini', c_5: 'Codex', c_6: 'Cursor', c_7: 'Grok', c_8: 'Bolt', c_9: 'Zed' };
try {
  sql(Object.entries(NAMES).map(([id, name]) => `INSERT INTO apps (id, name, redirects, made_at) VALUES ('${id}', '${name}', '[]', 0);`).join(' '));
  const join = (p, ids) => sql(ids.map((id) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${p.name}-${id}', 'refresh', id, '${id}', ${Date.now() + 3_600_000} FROM people WHERE email = '${p.email}';`).join(' '));
  const back = (p) => p.app.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  for (const p of [ana, ben]) {
    const wide = (p.app.viewportSize()?.width ?? 0) >= 720, at = wide ? 'a desk' : 'a phone', room = wide ? 7 : 4;
    connect(p); const made = await p.ai('publish_page', { subject: 'Tide pools', title: 'Tide pools', html: work('Tide pools', '#12353B', '#F2E6CF') }), page = /id: (pg_[a-z0-9]+)/.exec(made)[1];
    // Aside called last, and ChatGPT is told by itself; Claude had made the page.
    join(p, ['c_2', 'c_3']); const who = `(SELECT id FROM people WHERE email = '${p.email}')`;
    sql(`INSERT INTO app_steps (person_id, app_id, origin, step, at) VALUES (${who}, 'c_3', '${BASE}', 'done', ${Date.now() + 1000}); INSERT INTO ask_waits (hash, person_id, app_id, made_at, until, seen_at) VALUES ('${p.name}-w', ${who}, 'c_2', ${Date.now()}, ${Date.now() + 3_600_000}, ${Date.now() + 600_000});`);
    sql(`DELETE FROM page_checks WHERE page_id = '${page}'; INSERT INTO page_checks (page_id, state, next_at, at, found) VALUES ('${page}', 'passed', 0, 0, '{\\"says\\":[],\\"codes\\":[\\"LEANS_LEFT\\",\\"WORD_BROKEN\\"]}');`);
    await p.play(page); const row = await until(async () => { const r = await p.row(); return r?.length === 3 && r; }, 'the three of them');
    check(row.map((a) => a.is).join(' | ') === 'Change it, with Claude | ChatGPT, hears you | Aside, waits to be opened' && row.every((a) => a.w >= 44 && a.h >= 44), `${at}: each by its mark, the one that made the page with the words beside it: ${row.map((a) => a.is).join(' | ')}`);
    const boxes = await p.app.evaluate(() => [...document.querySelectorAll('.focus-exit, .focus-more, .focus-ask .ais')].map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round((b.top + b.bottom) / 2)]; }).sort((a, b) => a[0] - b[0]));
    check(boxes.every(([l, r, y], i) => r <= (p.app.viewportSize().width) && (!i || l >= boxes[i - 1][1] - 1) && Math.abs(y - boxes[0][2]) <= 1), `${at}: in one row with the ✕ and the ⋯, none on another: ${JSON.stringify(boxes)}`); await p.shot('1-row');

    // tiffin's look at it, screen by screen: seen while it is on and once it is in, then gone; what was found stays one press away, and nothing waits for it.
    const look = () => p.app.evaluate(() => { const l = [...document.querySelectorAll('.focus-ask .ask-look')].find((e) => e.checkVisibility()); return l && { says: l.getAttribute('aria-label'), on: [...l.children].map((i) => i.dataset.has).join(' ') }; });
    const looked = async (state, on, codes = []) => { sql(`UPDATE page_checks SET state = '${state}', next_at = ${Date.now()}, found = '${JSON.stringify({ says: [], codes: ['LEANS_LEFT', 'WORD_BROKEN'], devices: Object.fromEntries(['phone', 'tablet', 'web'].map((k, i) => [k, { verdict: on[i], screens: [], fixes: on[i] === 'fix' ? codes.map((code) => ({ code })) : [] }])) }).replaceAll('"', '\\"')}' WHERE page_id = '${page}'`); await back(p); };
    check(await look() == null, `${at}: with its look long in, nothing is said of it`);
    await looked('waiting', ['unchecked', 'unchecked', 'unchecked']); check((await until(look, 'the look')).says === 'Not looked at yet on a phone, a tablet and a computer', `${at}: a look that is on is seen, on each kind of screen`); await p.shot('0-look');
    await looked('passed', ['ok', 'ok', 'fix'], ['WIDE_COLUMN']); const came = await until(async () => { const l = await look(); return l?.on === 'ok ok fix' && l; }, 'the look in'); check(came.says === 'Plays on a phone and a tablet. Something to mend on a computer', `${at}: and where it plays once it is in: ${came.says}`); await p.shot('0-looked');
    await until(async () => (await look()) == null, 'gone by itself');
    // The line: the one it goes to, the others one press away, and what its look found, to be said in one press.
    await p.open(); check(await p.line.getAttribute('placeholder') === 'Change it with Claude', `${at}: it goes to the AI that made the page, with nothing to choose`);
    check((await p.over.locator('.saying-chip').allTextContents()).join(' | ') === 'Mend the words cut in two | Fill the empty strip on the right | Fill the width on a computer', `${at}: what its look found is there to be said in one press`); await p.shot('2-line');
    await p.over.getByRole('button', { name: /^Aside/ }).click(); check(await p.line.getAttribute('placeholder') === 'Change it with Aside' && await p.app.evaluate(() => document.activeElement?.matches('.saying input')), `${at}: one press turns to another, and the keys stay`); await p.shot('3-turned');
    await p.over.getByRole('button', { name: /^Claude/ }).click(); await p.over.getByRole('button', { name: 'Mend the words cut in two' }).click(); await p.over.waitFor({ state: 'detached' });
    await until(async () => await p.says() === 'Waiting for Claude', 'said to it'); const mine = async () => (await p.j(`/api/pages/${page}/asks`)).mine;
    check((await mine())[0].for === 'Claude' && (await mine())[0].words === 'Mend the words cut in two', `${at}: said to that one alone`);
    await until(async () => (await p.row()).find((a) => a.out), 'its place'); const [claude] = await p.row(); check(claude.out && claude.has === 'asked' && claude.is === 'Claude, asked' && (await p.row()).every((a) => !a.word), `${at}: its mark is in what is said, its place in the row kept; and the row says no more in words`); await p.shot('4-asked');

    // It has not come to it: given to another, in one press.
    await p.open('Aside'); await p.shot('5-pass'); await p.over.getByRole('button', { name: 'Give it “Mend the words cut in two”' }).click(); await p.over.waitFor({ state: 'detached' });
    await until(async () => await p.says() === 'Waiting for Aside', 'given to another'); check((await mine()).length === 1 && (await mine())[0].for === 'Aside', `${at}: what no AI is on is given to another in one press, not said twice`);
    check(/No ask|nothing|not/i.test(await p.ai('take_ask', { id: (await mine())[0].id })), `${at}: and the first can no longer take it`);
    await p.press('Copy for Aside'); check(await p.app.evaluate(() => navigator.clipboard.readText()) === `Take ask ${(await mine())[0].id} from tiffin: "Mend the words cut in two"`, `${at}: an AI nothing reaches by itself gets the words in one press`);
    // One that hears by itself: nothing to open.
    await p.say('Slower waves', 'ChatGPT'); await until(async () => await p.says() === 'Waiting for ChatGPT', 'said to it');
    check(await p.app.evaluate(() => ![...document.querySelectorAll('.focus-ask .ask-ways > *')].some((b) => /ChatGPT/.test(b.textContent))), `${at}: one that hears by itself is not to be opened`); await p.shot('6-hears');

    // More of them than there is room for: the one that would take the next words stays, and those with something of this work.
    join(p, ['c_4', 'c_5', 'c_6', 'c_7', 'c_8', 'c_9']); await back(p); const many = await until(async () => { const r = await p.row(); return r?.length === room && r; }, 'as many as there is room for');
    check(many.at(-1).is === `${9 - (room - 1)} more` && ['Claude', 'ChatGPT', 'Aside'].every((n) => many.some((a) => a.is.startsWith(n))), `${at}: with nine, ${room} fit, and the rest are one press on: ${many.map((a) => a.is).join(' | ')}`); await p.shot('7-many');
    await p.app.evaluate(() => [...document.querySelectorAll('.focus-ask .ais button')].at(-1).click()); await p.line.waitFor(); check(await p.over.locator('.ai').count() === 9, `${at}: on the line they are all there`);
    const kept = await p.app.evaluate(() => { const m = document.querySelector('.saying-more'); return { over: document.documentElement.scrollWidth <= innerWidth, slides: m.scrollWidth > m.clientWidth, y: getComputedStyle(m).overscrollBehaviorX }; }); check(kept.over && kept.slides !== wide && kept.y === 'contain', `${at}: ${wide ? 'all in sight' : 'sliding by themselves, not the page'}: ${JSON.stringify(kept)}`); await p.shot('8-all');
    await p.app.keyboard.press('Escape'); await p.over.waitFor({ state: 'detached' });
  }
  // The keys of a phone, stood in for by what the browser says of what is in sight: Safari's window stays and may be panned, a Home Screen app's shrinks to them.
  { const size = ana.app.viewportSize(), tall = () => ana.app.evaluate(() => Math.round(document.querySelector('.pages iframe').getBoundingClientRect().height)), at = () => ana.app.evaluate(() => { const b = document.querySelector('.saying form').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; });
    await ana.app.evaluate(() => { const t = new EventTarget(), vv = { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener: (...a) => t.addEventListener(...a), removeEventListener: (...a) => t.removeEventListener(...a) }; Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); window.__keys = (h, top) => { vv.height = h; vv.offsetTop = top; t.dispatchEvent(new Event('resize')); }; });
    const keys = (h, top) => ana.app.evaluate(([a, b]) => window.__keys(a, b), [h, top]);
    await ana.open(); await ana.app.waitForTimeout(400); await keys(500, 0); const plain = await at(); await keys(500, 64); const panned = await at();
    check(plain[1] === 492 && panned[1] === 556 && plain[0] > 300 && await tall() === size.height, `the line stands on the keys, panned too, and the work is as it was: ${plain} ${panned}`);
    await ana.app.setViewportSize({ width: size.width, height: 500 }); await keys(500, 0); await ana.app.waitForTimeout(300); const home = await at();
    check(home[1] === 492 && await tall() === size.height, `where the window shrinks to them the work keeps its height: ${home}, ${await tall()}`); await ana.shot('8-keys');
    await ana.app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' }); check(await tall() === size.height, 'and as they go');
    await ana.app.setViewportSize(size); await ana.app.waitForTimeout(200); check(await tall() === size.height && await ana.app.evaluate(() => !document.querySelector('.scene').style.height), 'gone, the stage is the window\'s again'); }
  // The line in the light look, over a light page.
  const paper = await put(ana, 'Paper kites', work('Paper kites', '#F4EAD8', '#23405C')); await ana.app.emulateMedia({ colorScheme: 'light' }); await ana.play(paper); await until(() => ana.row(), 'them'); await ana.shot('9-light'); await ana.open(); await ana.shot('9-light-line');
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
