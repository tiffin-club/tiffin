// Said to a work while it plays (CONTEXT.md Ask), on the place with no agents of its own: it waits for an AI of the person's, which takes
// it over the connector and sends what it comes to, and that comes in where they are watching, one press from what was. Two people at one
// work, a phone and a desk, in a real browser on the real worker (wrangler dev, local D1/R2, its own empty state). The calls of their AIs
// are real calls to /mcp, made by this script.
//   vite build && node tests/ask.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { BASE, browser, sql, ana, ben, connect, put, front, done } = await two(8831);
try {
  // ---- A page of her own, and no AI connected yet.
  // With a picture it names as it lies beside its html, and another in its place once it is changed.
  const pictured = (html) => html.replace('</body>', '<img src="front.jpg" alt="Boats on the sea" width="96" height="208" style="position:fixed;left:24px;top:96px"></body>');
  const pictureUp = async (who) => { const id = (await who.stage())?.id; for (const f of who.app.frames()) if (id && f.url().includes(id)) { const w = await f.evaluate(() => { const i = document.querySelector('img[src$="front.jpg"]'); return i ? [i.complete && i.naturalWidth, document.querySelector('h1').textContent] : null; }).catch(() => null); if (w) return w; } return null; };
  const boats = await put(ana, 'Paper boats', pictured(work('Paper boats', '#F4EAD8', '#23405C')));
  check(/^pg_/.test(boats), 'a page of hers is up');
  await ana.play(boats); await ana.app.waitForTimeout(1200); check(await ana.onWork() === 0, 'a work that plays is watched: nothing to be said to it stands over it'); await ana.back(); const only = await until(() => ana.way(), 'the stage\'s way to say something');
  check(/^Change it(\.|$)/.test(only.is) && only.word === 'Change it' && only.h >= 44 && await ana.says() === null, 'set back, with no AI connected, the stage says it can be changed, and nothing else: ' + JSON.stringify([only, await ana.says()])); await ana.shot('1-playing');
  // Said over the work itself: the line takes the keys in the same press, nothing covers what plays, and what was begun is there again.
  await ana.open(); check(await ana.app.evaluate(() => document.activeElement?.matches('.saying textarea')), 'the line takes the keys in the same press');
  const uncovered = await ana.app.evaluate(() => { const h = innerHeight, l = document.querySelector('.saying-foot').getBoundingClientRect(); return { top: Math.round(l.top / h * 100), curtain: document.querySelector('.curtain').dataset.state, ground: getComputedStyle(document.querySelector('.saying')).backgroundColor }; });
  check(uncovered.top > 70 && uncovered.curtain === 'closed' && uncovered.ground === 'rgba(0, 0, 0, 0)', 'the work is in sight while she writes: ' + JSON.stringify(uncovered));
  await ana.line.fill('Make the sea'); await ana.shot('1-line'); await ana.app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' }); check(!(await ana.app.locator('.pause').count()), 'one Escape puts the line away, and the work plays on');
  await ana.open(); check(await ana.line.inputValue() === 'Make the sea', 'and what she had begun is there when she comes back to it'); await ana.app.mouse.click(195, 300); await ana.over.waitFor({ state: 'detached' }); check(true, 'a press on the work puts it away too');
  await ana.say('Make the sea warmer, like evening');
  check(await ana.says() === 'No AI connected yet' && await ana.app.getByRole('button', { name: 'Connect your AI' }).first().isVisible(), 'with no AI connected her words are kept, and it says that nobody has them'); await ana.shot('2-kept');
  check((await ana.stage()).name === 'Paper boats', 'the page plays on under it');
  connect(ana); connect(ben);
  await ana.play(boats); await ana.app.locator('.focus-more[data-news]').waitFor({ timeout: 8000 }); check(await ana.onWork() === 0, 'come back to, a dot on the ⋯ tells of them, and nothing over the work'); await ana.back(); await until(async () => await ana.says() === 'Not with Claude yet', 'her words, still there, and that Claude has not got them'); await ana.shot('3-waits');
  await ana.past(); const give = ana.app.locator('.ask-hands a'); await give.waitFor({ timeout: 6000 });
  const href = decodeURIComponent(await give.getAttribute('href')); await ana.shot('4-hands');
  check(/^https:\/\/claude\.ai\/new\?q=Take ask ak_[a-z0-9]{12} from tiffin: "Make the sea warmer, like evening"$/.test(href), 'connected, it is one press from her words in that AI: ' + href);

  // ---- Another of hers, to whose chat tiffin knows no way: named all the same, and first, for it called last.
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_3', 'Aside', '[]', 0); INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT 'her-aside', 'refresh', id, 'c_3', ${Date.now() + 3_600_000} FROM people WHERE email = '${ana.email}'; INSERT INTO app_steps (person_id, app_id, origin, step, at) SELECT id, 'c_3', '${BASE}', 'done', ${Date.now()} FROM people WHERE email = '${ana.email}'`);
  await ana.app.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await ana.talk.getByText('Not with an AI yet', { exact: true }).waitFor({ timeout: 6000 });
  const aside = ana.app.locator('.ask-hands > *').first(); check(await aside.textContent() === 'Copy for Aside' && (await aside.boundingBox()).height >= 44, 'the AIs of hers are named, the one she used last first'); await ana.shot('4-named');
  await aside.click(); await ana.app.getByText('Copied. Paste it in Aside').waitFor(); check(await ana.app.evaluate(() => navigator.clipboard.readText()) === `Take ask ${/ak_[a-z0-9]{12}/.exec(href)[0]} from tiffin: "Make the sea warmer, like evening"`, 'one press, and her words are ready to be pasted there');
  sql(`DELETE FROM app_tokens WHERE app_id = 'c_3'`);

  // ---- Another AI of hers that can be told by itself (tests/events.test.ts holds how; here, what the stage says of it).
  const her = `(SELECT id FROM people WHERE email = '${ana.email}')`, back = () => ana.app.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_2', 'ChatGPT', '[]', 0); INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT 'her-chatgpt', 'refresh', id, 'c_2', ${Date.now() + 3_600_000} FROM people WHERE email = '${ana.email}'; INSERT INTO app_steps (person_id, app_id, origin, step, at) SELECT id, 'c_2', '', 'events', 0 FROM people WHERE email = '${ana.email}';`);
  await back(); const always = ana.app.getByRole('link', { name: 'Always send to ChatGPT' }); await always.waitFor({ timeout: 6000 }); await ana.shot('4-always');
  check((await always.boundingBox()).height >= 44, 'an AI that can hear of her words by itself is offered all of them, in one press');
  sql(`UPDATE asks SET told_app = 'ChatGPT', told_at = ${Date.now()} WHERE person_id = ${her} AND state = 'waiting'`);
  await ana.talk.getByText('Sent to ChatGPT').waitFor({ timeout: 8000 }); check(await ana.app.locator('.ask-hands').count() === 0, 'sent to it, that is what is said, and there is nothing to hand over'); await ana.shot('4-sent');
  sql(`UPDATE asks SET told_app = NULL, told_at = NULL WHERE person_id = ${her}; DELETE FROM app_tokens WHERE app_id = 'c_2'`);
  await ana.quit();

  // ---- Taken, under way, arrived.
  const id = /ak_[a-z0-9]{12}/.exec(href)[0];
  await ana.ai('take_ask', { id }); await until(async () => await ana.says() === 'Claude is on it', 'the stage saying who has it');
  check(true, 'taken, the stage says whose AI is on it, and only then'); await ana.shot('5-taken'); await ana.whole(); check(await ana.onWork() === 0, 'and she watches on, with nothing over the work'); await ana.shot('5-watched');
  await ana.ai('update_page', { id: boats, ask: id, html: pictured(work('Paper boats at dusk', '#C9603C', '#FFF1DC')), assets: (await front(work('Paper boats at dusk', '#C9603C', '#FFF1DC'))).assets, change_description: 'The sea at dusk' });
  await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'the change on the stage');
  await until(async () => await ana.says() === 'The sea at dusk', 'the stage saying what changed');
  check((await ana.stage()).id === boats, 'what came is on the stage she never left, and the stage says what changed'); await ana.shot('6-arrived');
  const link = `${BASE}/play/${boats}?k=${encodeURIComponent((await ana.j(`/api/pages/${boats}/link`, 'POST', {})).key)}`, others = async () => /<h1[^>]*>([^<]*)/.exec(await (await fetch(link)).text())?.[1];
  check(await others() === 'Paper boats', 'hers alone: by its link, anyone else has the page as it was');
  await ana.press('Before'); await until(async () => (await ana.stage())?.name === 'Paper boats', 'the page as it was');
  await until(async () => { const [w, name] = await pictureUp(ana) ?? []; return w > 0 && name === 'Paper boats'; }, 'its picture as it was, too'); check(true, 'the page as it was has its pictures');
  await ana.shot('7-before'); await until(() => ana.app.evaluate(() => document.querySelector('.focus-ask .ask-was')?.getAttribute('aria-label') === 'After'), 'the way back to what came: the same press on the same picture');
  check(await ana.app.evaluate(() => !document.querySelector('.ask-keep')), 'beside the page as it was there is no Keep, which would read as said to that');
  await ana.press('After'); await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'the page as it is');
  check(true, 'one press turns to the page as it was, one more back');
  await ana.past(); await ana.app.getByRole('button', { name: 'Undo', exact: true }).waitFor();
  // What changed is read across the card, however many ways there are to go from it.
  const laid = await ana.talk.locator('[data-is="change"]').last().evaluate((li) => { const box = (e) => e.getBoundingClientRect(), p = box(li.querySelector('p')), row = box(li), ways = [...li.querySelectorAll('button')].map(box); return { wide: Math.round(row.right - p.right), under: ways.every((b) => b.top >= p.bottom - 1), tall: Math.min(...ways.map((b) => b.height)), n: ways.length }; });
  check(laid.n > 1 && laid.wide <= 1 && laid.under && laid.tall >= 44, 'what changed has the whole width, and the ways to go from it are under it: ' + JSON.stringify(laid)); await ana.shot('7-card');
  await ana.app.getByRole('button', { name: 'Undo' }).click(); await until(async () => (await ana.stage())?.name === 'Paper boats', 'undone');
  await ana.app.getByRole('button', { name: 'Bring back' }).click(); await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'brought back');
  check(true, 'undone and brought back from the curtain'); await ana.quit();
  // Where it plays, under what changed. It only tells: Keep is there whatever was found.
  sql(`UPDATE page_checks SET found = '${JSON.stringify({ says: [], codes: [], devices: Object.fromEntries([['phone', 'ok'], ['tablet', 'ok'], ['web', 'fix']].map(([k, verdict]) => [k, { verdict, screens: [], fixes: verdict === 'fix' ? [{ code: 'WIDE_COLUMN' }] : [] }])) }).replaceAll('"', '\\"')}' WHERE page_id = '${boats}'`); await back();
  await until(() => ana.app.evaluate(() => [...document.querySelectorAll('.focus-ask .ask-words .ask-look')].some((l) => l.checkVisibility() && l.getAttribute('aria-label') === 'Plays on a phone and a tablet. Something to mend on a computer')), 'where it plays');
  // Her yes, beside what changed: a press of a finger's size, and it is up for everyone.
  const yes = await ana.app.evaluate(() => { const b = [...document.querySelectorAll('.focus-ask .ask-keep')][0]?.getBoundingClientRect(); return b && [b.width, b.height, b.left >= 0 && b.right <= innerWidth]; });
  check(Boolean(yes) && yes[0] >= 44 && yes[1] >= 44 && yes[2], 'Keep is a finger wide, on the screen: ' + JSON.stringify(yes)); await ana.shot('7-keep');
  await ana.press('Keep'); await until(async () => await others() === 'Paper boats at dusk', 'what she kept, by its link');
  await until(() => ana.app.evaluate(() => !document.querySelector('.ask-keep')), 'nothing left to keep'); check((await ana.stage()).name === 'Paper boats at dusk', 'kept, it is up for everyone, and plays on where she is'); await ana.shot('7-kept');
  // One her AI sends by itself, from its own chat, comes in where she is watching too; undone, it leaves the page she kept.
  await ana.ai('update_page', { id: boats, html: work('Paper boats, far out', '#2B4A6F', '#FFF1DC'), change_description: 'Farther out' });
  await until(async () => (await ana.stage())?.name === 'Paper boats, far out', 'what her AI sent by itself', 25_000); await until(async () => await ana.says() === 'Farther out', 'the stage saying what it sent'); check(await others() === 'Paper boats at dusk', 'a change nobody asked for waits for her word as well'); await ana.shot('7-unasked');
  await ana.press(); await ana.line.waitFor(); await ana.shot('7-unasked-open'); await ana.over.getByRole('button', { name: 'Undo the change' }).click(); await until(async () => (await ana.stage())?.name === 'Paper boats at dusk', 'the page she kept'); check(true, 'and undone, from the line itself, it is as she kept it'); await ana.over.waitFor({ state: 'detached' });

  // ---- One work, two people at once: his, open to spin-offs.
  const harbour = await put(ben, 'Night harbour', work('Night harbour', '#10243A', '#F3E9D2'));
  await ben.j(`/api/pages/${harbour}/remixable`, 'POST', { on: true });
  sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${harbour}'`);
  await ana.play(harbour); await ben.play(harbour);
  await ana.open(); check(await ana.line.getAttribute('placeholder') === 'Your spin-off, with Claude', 'over someone else\'s work the line says whose what comes will be'); await ana.shot('8-theirs-line'); await ana.app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' });
  await ana.say('Snow on the harbour, and quieter'); await ana.shot('8-theirs-said');
  const [snow] = (await ana.j(`/api/pages/${harbour}/asks`)).mine;
  await ana.ai('take_ask', { id: snow.id });
  await ben.app.waitForTimeout(1200); check(await ben.onWork() === 0 && !(await ben.app.locator('.focus-more[data-news]').count()), 'who else is at it is no news over what he watches'); await ben.back();
  await until(async () => await ben.says() === 'Ana is making a spin-off', 'him seeing that she is at it', 25_000);
  check(!(await ben.app.locator('.app').textContent()).includes('Snow on the harbour'), 'he sees that she is making a spin-off, and not her words'); await ben.shot('1-beside');
  await ben.say('One lamp lit on the pier'); await ben.past(); await ben.shot('2-both');
  check(/Ana is making a spin-off · with Claude/.test(await ben.talk.textContent()), 'over his own words he sees who else is at it, and with which AI'); await ben.quit();
  const [lamp] = (await ben.j(`/api/pages/${harbour}/asks`)).mine;
  await ben.ai('take_ask', { id: lamp.id });
  const [came] = await Promise.all([
    ana.ai('publish_page', { ask: snow.id, subject: 'Snow harbour', title: 'Snow harbour', html: work('Snow harbour', '#DCE6EE', '#1B2B3C'), change_description: 'Snow on the harbour' }),
    ben.ai('update_page', { id: harbour, ask: lamp.id, html: work('Night harbour, one lamp', '#0D1622', '#F6C667'), change_description: 'One lamp lit' }),
  ]);
  const hers = /id: (pg_[a-z0-9]+)/.exec(came)?.[1]; check(Boolean(hers) && hers !== harbour, 'what she asked for came as a page of her own');
  await until(async () => (await ana.stage())?.id === hers, 'her spin-off on her stage'); await until(async () => (await ben.stage())?.name === 'Night harbour, one lamp', 'his change on his');
  check((await ben.stage()).id === harbour, 'each has what they asked for, where they were watching: neither wrote over the other');
  await until(async () => await ana.says() === 'Snow on the harbour', 'what changed, said over hers'); await ana.shot('9-theirs-came'); await ben.shot('3-came');
  await ana.press('Before'); await until(async () => (await ana.stage())?.id === harbour, 'the work it came of'); await ana.shot('10-theirs-before');
  await ana.press('After'); await until(async () => (await ana.stage())?.id === hers, 'hers again');
  check(true, 'before is the work it came of, one page back');

  await ben.press('Before'); await until(async () => (await ben.stage())?.name === 'Night harbour', 'his as it was'); await ben.press('After'); await until(async () => (await ben.stage())?.name === 'Night harbour, one lamp', 'his as it is');
  await ben.past(); await until(async () => (await ben.talk.textContent()).includes('Yours alone until you keep it'), 'who sees it'); await ben.shot('4-held');
  await ben.app.locator('.st-act[data-keep]').click(); await until(async () => (await ben.talk.textContent()).includes('Yours alone until its check passes'), 'kept, and what it waits for'); await ben.shot('5-kept'); await ben.quit();
  check((await ana.j(`/api/pages/${harbour}/asks`)).mine.length === 1, 'a change to a work in the Lounge is his alone until he keeps it and its check passes, and turns back too');

  // ---- What does not come, and what is let go.
  await ana.play(harbour); await ana.say('Real ships from the port\'s own list');
  const ships = (await ana.j(`/api/pages/${harbour}/asks`)).mine[0];
  await ana.ai('take_ask', { id: ships.id }); await ana.ai('take_ask', { id: ships.id, cannot: 'The port has no open list' });
  await until(async () => await ana.says() === 'The port has no open list', 'why it did not come'); check(true, 'what could not be made says why, where it was asked'); await ana.shot('11-failed');
  await ana.press(); check(await ana.line.inputValue() === 'Real ships from the port\'s own list', 'and its words are one press from being said again');
  await ana.line.fill('Slower waves'); await ana.app.keyboard.press('Enter'); await until(async () => /^Not with /.test(await ana.says()), 'said'); await ana.past(); await ana.app.getByRole('button', { name: 'Stop: Slower waves' }).click();
  await until(async () => (await ana.talk.textContent()).includes('Stopped'), 'let go'); await ana.shot('12-stopped'); await ana.quit();
  check(/stopped/i.test(await ana.ai('take_ask', { id: (await ana.j(`/api/pages/${harbour}/asks`)).mine[0].id })), 'let go, no AI takes it');

  // ---- Gone on to something else: told when it has come, and led there.
  await ana.play(boats); await ana.say('A lighthouse, far off'); const far = (await ana.j(`/api/pages/${boats}/asks`)).mine[0];
  await ana.app.goto(BASE + '/'); await ana.app.waitForTimeout(1500);
  await ana.ai('take_ask', { id: far.id }); await ana.ai('update_page', { id: boats, ask: far.id, html: work('Boats and a lighthouse', '#7A3B2A', '#FFF1DC'), change_description: 'A lighthouse, far off, turning' });
  const note = ana.app.getByText('A lighthouse, far off, turning', { exact: true }).last(); await note.waitFor({ timeout: 15_000 }); await ana.shot('13-told');
  await note.click(); await until(async () => (await ana.stage())?.name === 'Boats and a lighthouse', 'the page it told of'); check(true, 'gone home, she is told when it has come, and a tap plays it'); await ana.shot('14-led');

  // ---- From a card's own menu, and the key: straight to the line, with the work playing under it.
  await ana.app.goto(BASE + '/'); await ana.app.getByRole('button', { name: /^Actions for Night harbour/ }).first().click({ timeout: 8000 });
  await ana.app.getByRole('button', { name: 'Change it' }).click(); await until(async () => (await ana.stage())?.id === harbour, 'the work of that card'); await until(() => ana.app.evaluate(() => document.activeElement?.matches('.saying textarea')), 'the line taking the keys');
  check(true, 'a card\'s menu leads to the line over the work itself'); await ana.shot('15-from-menu'); await ana.app.keyboard.press('Escape'); await ana.over.waitFor({ state: 'detached' });
  await ben.play(harbour); await ben.app.waitForTimeout(1500); await ben.app.locator('body').press('/'); await until(() => ben.app.evaluate(() => document.activeElement?.matches('.saying textarea')), 'the line, by its key'); check(true, 'and the / key does, on a desk'); await ben.app.keyboard.press('Escape'); await ben.over.waitFor({ state: 'detached' });

  // ---- Said by someone who is not in yet: kept, and there with the work once they are.
  const cyCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }), cy = await cyCtx.newPage(), as = (path, body) => cy.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).ok, [path, body]);
  await cy.goto(`${BASE}/?p=${harbour}`); await cy.locator('.focus-more[data-on]').click({ timeout: 12_000 }); await cy.locator('.focus-ask button').first().click({ timeout: 12_000 }); await cy.getByRole('textbox', { name: /^Say what to change/ }).fill('Fog, at first light'); await cy.keyboard.press('Enter');
  await cy.getByRole('button', { name: 'Continue as a test person' }).waitFor({ timeout: 6000 }); check(true, 'signed out, their words lead to signing in');
  await as('/auth/test', {}); await as('/api/age', { year: 1990 }); await as('/api/join', {}); await cy.goto(BASE + '/');
  await cy.locator('.focus-ask').getByText('No AI connected yet').first().waitFor({ timeout: 12_000 }); const fog = (await cy.evaluate(async (p) => (await fetch(p)).json(), `/api/pages/${harbour}/asks`)).mine; check(fog.length === 1 && fog[0].words === 'Fog, at first light', 'and are there with the work once they are in, not to be said again'); await cyCtx.close();

  // ---- A work its maker keeps to himself has nothing to press.
  const shut = await put(ben, 'Glass garden', work('Glass garden', '#20402E', '#EAF5EC')); sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${shut}'`);
  await ana.play(shut); await ana.app.waitForTimeout(1500); check(await ana.says() === null && !(await ana.way()), 'over a work not open to spin-offs there is no such way');
  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
