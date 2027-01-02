// The talk with an AI over a work (web/src/Talk.tsx): written, given a file, spoken, answered, handed to another, stopped and said again. Two
// people in a real browser on the real worker (tests/two.mjs); what their AI does is really called, at /mcp; Scribe's socket is stood in.
//   vite build && node tests/talk.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until, work } from './two.mjs';

const { ana, ben, sql, connect, put, done } = await two(8839), scribe = { open: null, sound: 0 };
try {
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_2', 'ChatGPT', '[]', 0);`);
  for (const p of process.env.ONE ? [ana] : [ana, ben]) {
    const app = p.app, box = (s) => app.locator(s).boundingBox(), field = app.locator('.tk-line textarea'), room = app.locator('.tk-room'), state = (is) => until(async () => await room.count() && await room.getAttribute('data-state') === is, `the talk ${is}`);
    await p.ctx.grantPermissions(['microphone', 'clipboard-read', 'clipboard-write']);
    await app.route(/\/api\/hear(\/done|\/log)?$/, (r) => r.fulfill({ json: r.request().method() === 'POST' && r.request().url().endsWith('/api/hear') ? { id: 'h1', seconds: 60, url: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime?t=1' } : { ok: true } }));
    await app.routeWebSocket(/api\.elevenlabs\.io/, (ws) => { scribe.open = ws; ws.onMessage((m) => { const x = JSON.parse(m); if (x.message_type === 'input_audio_chunk') scribe.sound++; if (x.commit && scribe.last) ws.send(JSON.stringify({ message_type: 'committed_transcript', text: scribe.last })); }); ws.onClose(() => { if (scribe.open === ws) scribe.open = null; }); });
    connect(p); sql(`INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${p.name}-2', 'refresh', id, 'c_2', ${Date.now() + 9e7} FROM people WHERE email = '${p.email}'`);
    const boats = await put(p, 'Paper boats', work('Paper boats', p === ana ? '#1F4B5A' : '#1F4B5C', '#fff')), asks = async () => (await p.j(`/api/pages/${boats}/asks`)).mine;
    const open = async () => { if (!(await app.locator('.focus-say').isVisible())) await p.back(); await app.locator('.focus-say').click(); await app.locator('.tk').waitFor(); };
    await p.play(boats); await open();

    // ---- Somewhere to begin: what somebody else said of it, in the field to be changed, and not sent.
    check(!(await app.locator('.tk-from').count()), 'nobody has said anything of it, and nothing is made up');
    sql(`UPDATE pages SET lounge_at = ${Date.now()}, link_gen = 1 WHERE id = '${boats}'`);
    await (p === ana ? ben : ana).j('/api/comment', 'POST', { page: boats, text: 'A third boat' }); await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' }); await open();
    if (app.viewportSize().width < 700) { const row = await box('.tk-chips'); check(row.x === 0 && row.width === app.viewportSize().width, 'on a phone they run on to the edges of the screen'); }
    await app.locator('.tk-from').click(); check(await field.inputValue() === 'A third boat' && !(await asks()).length, 'their words are in the field, and wait there'); await field.fill(''); sql(`UPDATE pages SET lounge_at = NULL WHERE id = '${boats}'`);

    // ---- Written: the keys at once, a draft kept, Send at the end.
    check(await field.evaluate((e) => e === document.activeElement), 'one press and the field has the keys');
    const send = await box('.tk-send'); check(send.width >= 44 && send.height >= 44, 'Send is a finger wide'); await p.shot('1-type');
    await field.fill('Make the sea'); await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' }); await open();
    check(await field.inputValue() === 'Make the sea', 'what was begun is there when they come back');
    await field.evaluate((e) => { const d = new DataTransfer(); d.items.add(new File(['tide table'], 'tides.txt', { type: 'text/plain' })); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    await app.locator('.tk-file[data-doc]').waitFor(); await p.shot('2-given');
    await field.fill('Make the sea warmer'); await app.keyboard.press('Enter'); await room.waitFor(); await until(async () => (await asks()).length === 1, 'the words kept');
    check((await asks())[0].files.length === 1, 'its file went with it'); check(await app.locator('.tk-stop').isVisible() && await app.locator('.tk-mine').innerText() === 'Make the sea warmer', 'what was said stands there, and can be stopped'); await p.shot('3-told');

    // ---- Taken; it says how it goes, and asks back.
    const id = (await asks())[0].id, got = await p.ai('take_ask', { id }); check(got.includes('Make the sea warmer') && got.includes('tides.txt'), 'their AI has the words and the file'); await state('on');
    await p.ai('take_ask', { id, working: 'Warming the water' }); await app.locator('.tk-its', { hasText: 'Warming the water' }).waitFor();
    await p.ai('take_ask', { id, question: 'What of the boats?', answers: ['As they are', 'Warmer too'] }); await state('ask'); await p.shot('4-asks');
    check((await app.locator('.tk-answer').allInnerTexts()).join() === 'As they are,Warmer too', 'it asks, with two answers to press');
    await app.locator('.tk-answer').nth(1).click(); await until(async () => (await asks())[0].says.some((s) => !s.app && s.said === 'Warmer too'), 'the answer kept'); check((await asks()).length === 1, 'an answer is the same ask');
    check((await p.ai('take_ask', { id })).includes('Warmer too'), 'their AI hears the answer'); await state('on');

    // ---- Said more, and while it is written what comes waits.
    await app.locator('.tk-more1').click(); await field.fill('And slower'); await p.ai('take_ask', { id, working: 'Now the boats' }); await app.locator('.tk-face[data-waits]').waitFor();
    check(await app.locator('.tk-its', { hasText: 'Now the boats' }).count() === 0, 'while they write, what it says waits'); await app.keyboard.press('Enter'); await until(async () => (await asks())[0].says.some((s) => s.said === 'And slower'), 'said to the same AI');
    // ---- It came to nothing, and is said again in one press.
    await p.ai('take_ask', { id }); await p.ai('take_ask', { id, cannot: 'The sea would not load' }); await state('fail'); await p.shot('5-fail');
    await app.locator('.tk-answer', { hasText: 'Try again' }).click(); await until(async () => (await asks()).length === 2, 'said anew'); await until(async () => (await room.getAttribute('data-state')) !== 'fail', 'waiting again');
    await app.locator('.tk-stop').click(); await until(async () => (await asks()).every((a) => !['waiting', 'taken'].includes(a.state)), 'stopped');

    // ---- Spoken: heard, a moment to take it back, and gone.
    await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' });
    await open(); if (await room.count()) await app.locator('.tk-more1').click(); await field.fill('@Cha'); check(await app.locator('.tk-picks button').count() === 1, '"@" leaves the ones it calls'); await app.keyboard.press('Enter');
    check(await app.locator('.tk-picks [aria-pressed=true]').getAttribute('title') === 'ChatGPT', 'and the next words go to it');
    scribe.sound = 0; const mic = app.getByRole('button', { name: 'Dictate' }), voice = app.getByRole('dialog', { name: 'Speak to your work' });
    // The first time, what happens to a voice is said before the microphone is on; no answer to it but Continue turns it on.
    await mic.click(); await voice.waitFor(); await app.waitForTimeout(700); await voice.getByRole('button', { name: 'Type instead' }).click(); await voice.waitFor({ state: 'detached' }); check(!scribe.open && await field.evaluate((e) => e === document.activeElement), 'asked first, and typed instead: nothing is heard and the field has the keys');
    await mic.click(); await voice.waitFor(); await app.waitForTimeout(700); await p.shot('5-voice'); await voice.getByRole('button', { name: /Continue|Allow/ }).click();
    await until(() => scribe.open && scribe.sound > 2, 'the sound going'); scribe.open.send(JSON.stringify({ message_type: 'partial_transcript', text: 'Fewer boats' }));
    await until(async () => await field.inputValue() === 'Fewer boats', 'the words in the field'); scribe.last = 'Fewer boats, please'; await app.keyboard.press('Enter'); await until(async () => (await asks()).some((a) => a.words === 'Fewer boats, please' && a.for === 'ChatGPT'), 'gone to ChatGPT, with the last word said'); scribe.last = null; check(true, 'sent while it hears: the last word said goes too');
    await state('none').catch(() => state('told')); if (await app.locator('.tk-hand').count()) { await p.shot('6-none'); await app.locator('.tk-hand button', { hasText: 'Claude' }).click(); await until(async () => (await asks()).some((a) => a.words === 'Fewer boats, please' && a.for === 'Claude'), 'handed to Claude'); check(true, 'not picked up, it is handed to another in one press'); }
    // ---- It has changed: what it was, and who can see it. Everyone and back, on the server too, and once more after they have left.
    await app.keyboard.press('Escape'); await app.locator('.tk').waitFor({ state: 'detached' }).catch(() => {});
    await p.ai('update_page', { id: boats, html: work('Paper boats', '#C9603C', '#fff'), hold: true, change_description: 'The sea at dusk', model: 'claude-opus-5-6', thinking: 'high' });
    const tell = app.locator('.came-tell').filter({ visible: true }), yes = tell.getByRole('button', { name: 'Everyone' }), no = tell.getByRole('button', { name: 'Only you' }), held = async () => Boolean((await p.j(`/api/pages/${boats}/asks`)).held), many = async () => (await p.j(`/api/pages/${boats}/versions`)).versions.length;
    await p.play(boats); await yes.waitFor(); const n0 = await many(); await p.shot('7-changed');
    check(await held() && await no.getAttribute('aria-pressed') === 'true', 'what came is theirs alone, and says so'); const t = await tell.boundingBox(); check(t.height >= 44 && t.width / 2 >= 44, 'both sides are a finger wide');
    await yes.click(); await until(async () => !(await held()), 'everyone has it'); check(await yes.getAttribute('aria-pressed') === 'true', 'and the switch stands there still');
    // On the work itself it is told as a mark to keep clear of, and goes once they have chosen.
    if (await app.locator('.focus-tell').count()) { const safe = () => app.frames().find((f) => f.url().includes(`/play/${boats}`)).evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tf-safe-bottom'))); check(await safe() >= app.viewportSize().height - t.y - 1, 'the work is told to keep off it'); await app.locator('.focus-tell').waitFor({ state: 'detached' }); check(true, 'chosen, it steps aside');
      await p.ai('update_page', { id: boats, html: work('Paper boats', '#8A5A3C', '#fff'), hold: true, change_description: 'Later' }); await p.play(boats); await yes.waitFor(); await app.waitForTimeout(800); const W = app.viewportSize(); if (W.width < 700) await app.touchscreen.tap(W.width / 2, 300); else await app.mouse.click(W.width / 2, 300);
      await app.locator('.focus-tell').waitFor({ state: 'detached', timeout: 3000 }); check(!(await app.locator('.focus-was').count()), 'a hand on the work itself, inside it, and it and what it was are out of the way'); }
    else { await no.click(); await until(held, 'theirs alone again'); check(await many() === n0 + 2, 'no version is lost'); await yes.click(); await until(async () => !(await held()), 'and out once more'); }
    check(!p.errors.length, 'nothing threw ' + p.errors.join(' '));
  }
} catch (e) { console.error(e.message); process.exitCode = 1; for (const p of [ana, ben]) await p.app.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/talk-fail-${p.name}.png` }).catch(() => {}); } finally { await done(); }
