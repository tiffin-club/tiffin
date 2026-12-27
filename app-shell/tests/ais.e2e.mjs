// The AIs a person has connected, at the foot of the work that plays (web/src/AskLine.tsx): the one the next words go to by its mark, and in
// the field all of them, in a list one press away; what is said goes to that one, with the work playing on. On a phone and at a desk at once, each with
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
    const wide = (p.app.viewportSize()?.width ?? 0) >= 720, at = wide ? 'a desk' : 'a phone';
    connect(p); const made = await p.ai('publish_page', { subject: 'Tide pools', title: 'Tide pools', html: work('Tide pools', '#12353B', '#F2E6CF') }), page = /id: (pg_[a-z0-9]+)/.exec(made)[1];
    // Aside called last, and ChatGPT is told by itself; Claude had made the page.
    join(p, ['c_2', 'c_3']); const who = `(SELECT id FROM people WHERE email = '${p.email}')`;
    sql(`INSERT INTO app_steps (person_id, app_id, origin, step, at) VALUES (${who}, 'c_3', '${BASE}', 'done', ${Date.now() + 1000}); INSERT INTO ask_waits (hash, person_id, app_id, made_at, until, seen_at) VALUES ('${p.name}-w', ${who}, 'c_2', ${Date.now()}, ${Date.now() + 3_600_000}, ${Date.now() + 600_000});`);
    sql(`DELETE FROM page_checks WHERE page_id = '${page}'; INSERT INTO page_checks (page_id, state, next_at, at, found) VALUES ('${page}', 'passed', 0, 0, '{\\"says\\":[],\\"codes\\":[\\"LEANS_LEFT\\",\\"WORD_BROKEN\\"]}');`);
    await p.play(page); await p.app.waitForTimeout(1200); check(await p.onWork() === 0, `${at}: watched, nothing to be said to it stands over the work`); await p.back(); const one = await until(() => p.way(), 'the one the words go to');
    check(one.is === 'Change it with Claude' && one.word === 'Change it with Claude' && !one.hears && one.w >= 44 && one.h >= 44, `${at}: the one that made the page, by its mark, and what it is for: ${JSON.stringify(one)}`);
    const boxes = await p.app.evaluate(() => [...document.querySelectorAll('.focus-exit, .rail > :last-child, .focus-ask .ask-bar')].map((e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round((b.top + b.bottom) / 2)]; }).sort((a, b) => a[0] - b[0]));
    check(boxes.every(([l, r, y], i) => r <= (p.app.viewportSize().width) && (!i || l >= boxes[i - 1][1] - 1) && Math.abs(y - boxes[0][2]) <= 1), `${at}: in one row with the ✕ and the ⋯, none on another: ${JSON.stringify(boxes)}`); await p.shot('1-row');

    // tiffin's look at it, screen by screen: seen while it is on and once it is in, then gone; what was found stays one press away, and nothing waits for it.
    const look = () => p.app.evaluate(() => { const l = [...document.querySelectorAll('.focus-ask .ask-look')].find((e) => e.checkVisibility()); return l && { says: l.getAttribute('aria-label'), on: [...l.children].map((i) => i.dataset.has).join(' ') }; });
    const looked = async (state, on, codes = []) => { sql(`UPDATE page_checks SET state = '${state}', next_at = ${Date.now()}, found = '${JSON.stringify({ says: [], codes: ['LEANS_LEFT', 'WORD_BROKEN'], devices: Object.fromEntries(['phone', 'tablet', 'web'].map((k, i) => [k, { verdict: on[i], screens: [], fixes: on[i] === 'fix' ? codes.map((code) => ({ code })) : [] }])) }).replaceAll('"', '\\"')}' WHERE page_id = '${page}'`); await back(p); };
    await p.back(); check(await look() == null, `${at}: with its look long in, nothing is said of it`);
    await looked('waiting', ['unchecked', 'unchecked', 'unchecked']); check((await until(look, 'the look')).says === 'Not looked at yet on a phone, a tablet and a computer', `${at}: a look that is on is seen, on each kind of screen`); await p.shot('0-look');
    await looked('passed', ['ok', 'ok', 'fix'], ['WIDE_COLUMN']); const came = await until(async () => { const l = await look(); return l?.on === 'ok ok fix' && l; }, 'the look in'); check(came.says === 'Plays on a phone and a tablet. Something to mend on a computer', `${at}: and where it plays once it is in: ${came.says}`); await p.shot('0-looked');
    await until(async () => (await look()) == null, 'gone by itself'); await p.whole();
    // The line: the one it goes to, the others one press away, and what its look found, to be said in one press.
    await p.open(); check(await p.line.getAttribute('placeholder') === 'Change it with Claude', `${at}: it goes to the AI that made the page, with nothing to choose`);
    check((await p.over.locator('.saying-chip').allTextContents()).join(' | ') === 'Mend the words cut in two | Fill the empty strip on the right | Fill the width on a computer', `${at}: what its look found is there to be said in one press`); await p.shot('2-line');
    // The work keeps the whole screen under it, playing.
    check(await p.app.evaluate(() => { const s = document.querySelector('.stage').getBoundingClientRect(), f = document.querySelector('.saying-field').getBoundingClientRect(); return s.width === innerWidth && s.height === innerHeight && document.querySelector('.pages iframe').offsetHeight === innerHeight && (innerWidth >= 720 || innerWidth - f.right <= 16); }), `${at}: the work has the whole screen as it is written in, and the field reaches its far side`);
    // All of theirs, by the face it goes to: side by side, each by its name, and what it is at told to who asks.
    const face = p.over.locator('.saying-to'), box = await face.boundingBox(); await face.click(); const rows = () => p.over.locator('.choose .ai').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label') ?? e.textContent));
    check(box.width >= 44 && box.height >= 44 && (await rows()).join(' | ') === 'ChatGPT, listening | Aside, here just now | Connect another', `${at}: a press on the face opens the others, each as it is: ${(await rows()).join(' | ')}`);
    check(await p.app.evaluate(() => { const c = document.querySelector('.choose'), all = [...c.querySelectorAll('.ai')]; return c.offsetHeight === 44 && all.every((e) => e.offsetHeight >= 44 && e.offsetWidth >= 44) && document.activeElement?.matches('.saying textarea'); }), `${at}: three of them in one row, each a finger's, and the keys stay`); await p.shot('3-choose'); await face.click(); check(await p.over.locator('.choose').count() === 0, `${at}: pressed again, it is away`);
    // By name too, as anyone is called in a talk: Enter turns to it and sends nothing, and its name is not among the words.
    await p.line.fill('Colder water @c'); const named = await p.over.getByRole('group', { name: 'Your AIs' }).locator('.ai span').allInnerTexts(); await p.shot('3-at'); await p.line.fill('Colder water @as'); await p.app.keyboard.press('Enter');
    check(named.join() === 'Claude,ChatGPT' && await p.line.inputValue() === 'Colder water ' && await p.line.getAttribute('placeholder') === 'Change it with Aside' && !(await p.j(`/api/pages/${page}/asks`)).mine.length, `${at}: "@" lists them by name, and Enter turns to the one it names: ${named.join()}`);
    await p.line.fill(''); await p.turn('Claude'); check(await p.line.getAttribute('placeholder') === 'Change it with Claude' && await p.app.evaluate(() => document.activeElement?.matches('.saying textarea')), `${at}: turned to another from the list, and the keys stay`); await p.shot('3-turned');
    // What is pasted is theirs to paste: the phone's own menu is let up on the words, and more than a line of them stands on the screen, all of its width.
    const held = await p.line.evaluate((e) => { const c = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); e.dispatchEvent(c); const s = getComputedStyle(e); return { let: !c.defaultPrevented, select: s.userSelect, touch: s.touchAction }; });
    await p.app.evaluate(() => navigator.clipboard.writeText('Colder water, and the pools a little deeper.\nThe crab stays where it is, and the light comes from the left')); await p.app.keyboard.press('ControlOrMeta+V');
    const wide1 = await p.app.evaluate(() => { const t = document.querySelector('.saying textarea'), f = document.querySelector('.saying-field'), g = document.querySelector('.saying-foot'); return { value: t.value, all: t.scrollHeight <= t.clientHeight, share: Math.round(t.offsetWidth / g.offsetWidth * 100), tall: f.offsetHeight, over: t.getBoundingClientRect().bottom <= f.getBoundingClientRect().top, keys: document.activeElement === t }; });
    check(held.let && held.select !== 'none' && held.touch !== 'none' && wide1.value.includes('deeper.\nThe crab') && wide1.all && wide1.share === 100 && wide1.tall === 56 && wide1.over && wide1.keys, `${at}: pasted, it is there whole, on its own lines and large over the field, which is as high as it was: ${JSON.stringify([held, wide1])}`); await p.shot('3-pasted'); await p.line.fill('');
    await p.over.getByRole('button', { name: 'Mend the words cut in two' }).click(); await p.over.waitFor({ state: 'detached' });
    await until(async () => await p.says() === 'Not with Claude yet', 'said to it'); const mine = async () => (await p.j(`/api/pages/${page}/asks`)).mine;
    check((await mine())[0].for === 'Claude' && (await mine())[0].words === 'Mend the words cut in two', `${at}: said to that one alone`);
    check(await p.app.evaluate(() => document.querySelector('.room')?.dataset.is) === 'unsent' && !(await p.way()), `${at}: kept for one that does not hear by itself, it is not said to be with it`); await p.shot('4-asked');

    // It has not come to it: given to another, in one press.
    await p.open('Aside'); await p.shot('5-pass'); await p.over.getByRole('button', { name: 'Give it “Mend the words cut in two”' }).click(); await p.over.waitFor({ state: 'detached' });
    await until(async () => await p.says() === 'Not with Aside yet', 'given to another'); check((await mine()).length === 1 && (await mine())[0].for === 'Aside', `${at}: what no AI is on is given to another in one press, not said twice`);
    check(/No ask|nothing|not/i.test(await p.ai('take_ask', { id: (await mine())[0].id })), `${at}: and the first can no longer take it`);
    await p.press('Copy for Aside'); check(await p.app.evaluate(() => navigator.clipboard.readText()) === `Take ask ${(await mine())[0].id} from tiffin: "Mend the words cut in two"`, `${at}: an AI nothing reaches by itself gets the words in one press`);
    // One that hears by itself: nothing to open.
    await p.say('Slower waves', 'ChatGPT'); await until(async () => /^(Sending|Sent) to ChatGPT$/.test(await p.says()), 'on its way to one that hears');
    check(await p.app.evaluate(() => document.querySelector('.room [data-main]')?.textContent) === 'Watch something else', `${at}: one that hears by itself is not to be opened`); await p.shot('6-hears');

    // Nine of them: one mark over the work still, and all in the line.
    join(p, ['c_4', 'c_5', 'c_6', 'c_7', 'c_8', 'c_9']); await back(p); await p.app.waitForTimeout(1200); await p.shot('7-many');
    await p.open(); await p.over.locator('.saying-to').click(); check(await p.over.locator('.choose .ai:not(.ai-connect)').count() === 8, `${at}: in the list are all nine but the one it goes to`);
    const kept = await p.app.evaluate(() => { const m = document.querySelector('.choose'); return { over: document.documentElement.scrollWidth <= innerWidth, y: getComputedStyle(m).overscrollBehaviorY, half: m.offsetHeight <= innerHeight / 2 }; }); check(kept.over && kept.half && kept.y === 'contain', `${at}: in half the screen at most, and past that they roll by themselves: ${JSON.stringify(kept)}`); await p.shot('8-all');
    await p.app.keyboard.press('Escape'); await p.over.waitFor({ state: 'detached' });
  }
  // The keys of a phone, stood in for by what the browser says of what is in sight: Safari's window stays and may be panned, a Home Screen app's shrinks to them.
  { const size = ana.app.viewportSize(), tall = () => ana.app.evaluate(() => document.querySelector('.pages iframe').offsetHeight), at = () => ana.app.evaluate(() => { const b = document.querySelector('.saying-field').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; });
    await ana.app.evaluate(() => { const t = new EventTarget(), vv = { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener: (...a) => t.addEventListener(...a), removeEventListener: (...a) => t.removeEventListener(...a) }; Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); window.__keys = (h, top) => { vv.height = h; vv.offsetTop = top; t.dispatchEvent(new Event('resize')); }; });
    const keys = (h, top) => ana.app.evaluate(([a, b]) => window.__keys(a, b), [h, top]);
    await ana.open(); await ana.app.waitForTimeout(400); await keys(500, 0); const plain = await at(); await keys(500, 64); const panned = await at();
    check(plain[1] === 492 && panned[1] === 556 && plain[0] === 436 && await tall() === size.height, `the line stands on the keys, panned too, and the work is as it was: ${plain} ${panned}`);
    await ana.app.setViewportSize({ width: size.width, height: 500 }); await keys(500, 0); await ana.app.waitForTimeout(300); const home = await at();
    check(home[1] === 492 && await tall() === size.height, `where the window shrinks to them the work keeps its height: ${home}, ${await tall()}`); await ana.shot('8-keys');
    await ana.app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' }); check(await tall() === size.height, 'and as they go');
    await ana.app.setViewportSize(size); await ana.app.waitForTimeout(200); check(await tall() === size.height && await ana.app.evaluate(() => !document.querySelector('.scene').style.height), 'gone, the stage is the window\'s again'); }
  // The line in the light look, over a light page.
  const paper = await put(ana, 'Paper kites', work('Paper kites', '#F4EAD8', '#23405C')); await ana.app.emulateMedia({ colorScheme: 'light' }); await ana.play(paper); await ana.back(); await until(() => ana.way(), 'them'); await ana.shot('9-light'); await ana.open(); await ana.shot('9-light-line');
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
