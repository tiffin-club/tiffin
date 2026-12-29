// tiffin.ask() end to end: a work's buttons propose words, the app shows whom they go to, the words and Send. A press as the sheet
// comes up is nothing; the work waits for as long as the person reads; Cancel posts nothing; Send posts to the AI on the sheet,
// which is told the work wrote them. An AI that is gone is said, and no other is sent to until it is pressed. Signed out, the way
// is signing in, and the sheet comes back unsent. Runs on the real worker (wrangler dev, local D1/R2).
//   vite build && node tests/page-ask.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { createHash } from 'node:crypto';
import { check, two, until } from './two.mjs';

const A = 'Make the next chapter from Angle A.', B = 'Make the next chapter from Angle B.';
/** As long as a work may propose, in letters as wide as they come. */
const LONG = [...'다음 편은 아침 달리기에서 본 도토리를 따라 숲으로 들어가 줘. '.repeat(20)].slice(0, 299).join('').trim();

const acorn = (name, ground, ink) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title>
<style>html,body{margin:0;height:100%;background:${ground};color:${ink};font:600 16px/1.2 ui-sans-serif,system-ui,sans-serif}main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:16px;padding:96px 24px 0;box-sizing:border-box;text-align:center}h1{font:600 28px Georgia,serif;margin:0 0 16px}.choice{width:min(320px,100%);min-height:56px;padding:12px 20px;border-radius:999px;border:1px solid currentColor;background:none;color:inherit;font:inherit;font-size:17px;text-align:left;cursor:pointer}#log{margin:16px 0 0;font:500 13px/1.4 ui-monospace,monospace;opacity:.72;white-space:pre-wrap;max-width:320px}</style></head>
<body><main><h1>${name}</h1>
<button class="choice" id="a" type="button">A · Angle A — Deep-dive Photo #21</button>
<button class="choice" id="b" type="button">B · Angle B — Focus on Today's Habit</button>
<button class="choice" id="c" type="button">C · In my own words</button>
<p id="log" aria-live="polite">ready</p></main>
<script>
(function () {
  var words = { A: ${JSON.stringify(A)}, B: ${JSON.stringify(B)}, C: ${JSON.stringify(LONG)} }, log = document.getElementById('log');
  function say(t) { log.textContent = t; }
  function ask(k) {
    say('asking ' + k);
    if (!window.tiffin || typeof window.tiffin.ask !== 'function') { say('error ' + k + ' NO_BRIDGE'); return; }
    window.tiffin.ask(words[k], { label: 'Angle ' + k }).then(function (r) {
      say('sent ' + k + ' ' + (r && r.ask && r.ask.id));
    }, function (e) { say('error ' + k + ' ' + (e && e.code)); });
  }
  document.getElementById('a').addEventListener('click', function () { ask('A'); });
  document.getElementById('b').addEventListener('click', function () { ask('B'); });
  document.getElementById('c').addEventListener('click', function () { ask('C'); });
  addEventListener('tiffinstage', function (e) { if (e.detail && e.detail.on) say('ready'); });
})();
</script></body></html>`;

const { BASE, browser, sql, ana, ben, connect, put, done } = await two(8832);
const SHOTS = process.env.SHOTS || '';
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

const frameIn = async (p, id) => {
  for (let i = 0; i < 80; i++) {
    const frames = p.app.frames().filter((x) => x.url().includes(`/play/${id}`));
    for (const f of frames) {
      const ok = await f.evaluate(() => typeof window.tiffin === 'object' && typeof window.tiffin.ask === 'function' && window.tiffinOnStage === true).catch(() => false);
      if (ok) return f;
    }
    await p.app.waitForTimeout(150);
  }
  throw new Error(`no on-stage frame with tiffin.ask for ${id} on ${p.name}`);
};
const postsTo = (p, id) => {
  const got = [];
  p.app.on('request', (r) => { if (r.method() === 'POST' && r.url().includes(`/api/pages/${id}/asks`)) { try { got.push(r.postDataJSON()); } catch { got.push(null); } } });
  return got;
};
const logOf = (f) => f.evaluate(() => document.getElementById('log')?.textContent ?? '');
const pillOf = (p) => p.app.locator('.page-ask');
/** The sheet, once a press on it counts. */
const waitPill = async (p) => { await pillOf(p).waitFor({ timeout: 5000 }); await p.app.waitForTimeout(700); return pillOf(p).evaluate(async (el) => {
  await Promise.all(el.getAnimations().map((x) => x.finished.catch(() => undefined)));
  const r = el.getBoundingClientRect(), w = el.querySelector('.page-ask-words');
  return { said: [...el.querySelectorAll('p, button')].map((x) => x.textContent), name: el.getAttribute('aria-label'), face: Boolean(el.querySelector('.page-ask-to .ask-face')), off: el.querySelector('.pf-yes')?.disabled ?? null,
    whole: el.scrollHeight <= el.clientHeight + 1 && w.scrollHeight <= w.clientHeight + 1, box: { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), vw: innerWidth, vh: innerHeight } };
}); };
const on = (b) => b.left >= 0 && b.right <= b.vw && b.top >= 0 && b.bottom <= b.vh;
const press = (p, name) => pillOf(p).getByRole('button', { name, exact: true }).click();
/** Put away by a press beside it. */
const cancel = (p) => p.app.locator('.pf-veil').click({ position: { x: 20, y: 20 } });
const gone = (p, m) => until(async () => (await pillOf(p).count()) === 0, m);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

try {
  connect(ana); connect(ben);
  // Signed in now: the opening they came in by, drawn without end, is not left to run under the test.
  await Promise.all([ana, ben].map((p) => p.app.goto(BASE + '/')));
  const pageA = await put(ana, "Today's Acorn — tiffin.ask", acorn("Today's Acorn", '#F4EAD8', '#23405C'));
  check(/^pg_/.test(pageA), 'a page of Ana’s is up: ' + pageA);

  // ---- Ana, on a phone, on her own page: Angle A cancelled, then A sent, then B sent, on the same page.
  const posts = postsTo(ana, pageA);
  await ana.play(pageA);
  const f = await frameIn(ana, pageA);
  await ana.app.waitForTimeout(700);
  check(await f.evaluate(() => window.tiffinOnStage === true), 'the page is on stage in Focus, with the bridge');

  // A press that lands as the sheet comes up was meant for the work: nothing is sent, nothing is put away.
  await ana.app.evaluate(() => { new MutationObserver((_, o) => { const b = document.querySelector('.page-ask .pf-yes'); if (b) { o.disconnect(); setTimeout(() => { document.querySelector('.page-ask .pf-yes').click(); document.querySelector('.pf-veil').click(); }, 100); } }).observe(document.body, { childList: true, subtree: true }); });
  await f.locator('#a').click();
  const pillA = await waitPill(ana);
  check(posts.length === 0 && (await pillOf(ana).count()) === 1, 'a press as it comes up is nothing');
  check(eq(pillA.said, [A, 'Send']) && pillA.face && pillA.off === false, 'the face, the words and Send, and not a word more: ' + JSON.stringify(pillA.said));
  check(pillA.name === 'Send to Claude: Angle A' && pillA.whole && on(pillA.box), 'it is named, whole and on the phone: ' + JSON.stringify([pillA.name, pillA.box]));
  await shot(ana.app, 'mobile-A-pill');
  await cancel(ana);
  await gone(ana, 'a press beside it puts it away');
  await until(async () => (await logOf(f)).includes('error A CANCELLED'), 'the page is told it was cancelled');
  check(posts.length === 0, 'Cancel posts nothing');
  await f.locator('#a').click();
  await until(async () => (await logOf(f)).includes('error A COOLDOWN'), 'COOLDOWN on a second tap right after Cancel');
  check((await pillOf(ana).count()) === 0 && posts.length === 0, 'no sheet and no post inside the cooldown');
  await ana.app.waitForTimeout(2200);

  // Read for longer than any other ask may wait: the page still hears what came of it.
  await f.locator('#a').click();
  await waitPill(ana); await ana.app.waitForTimeout(9000);
  check(!/error/.test(await logOf(f)), 'the page waits while the person reads: ' + await logOf(f));
  await press(ana, 'Send');
  await gone(ana, 'the sheet gone after Send');
  await until(() => posts.length === 1, 'one POST of A');
  check(eq({ words: posts[0].words, to: posts[0].to, proposed: posts[0].proposed, label: posts[0].label }, { words: A, to: 'Claude', proposed: true, label: 'Angle A' }) && typeof posts[0].ticket === 'string' && posts[0].ticket.length > 20, 'it carries the words, the AI on the sheet, that the work proposed them, the name of the control pressed, and the ticket the page was served with: ' + JSON.stringify(posts[0]));
  const sentA = /sent A (ak_[a-z0-9]{12})/.exec(await until(async () => { const t = await logOf(f); return /sent A ak_/.test(t) ? t : null; }, 'the page sees tiffin.ask resolve'));
  const mineA = (await ana.j(`/api/pages/${pageA}/asks`)).mine;
  check(mineA.length === 1 && mineA[0].words === A && mineA[0].id === sentA?.[1] && mineA[0].proposed === true && mineA[0].for === 'Claude' && mineA[0].label === 'Angle A', 'it waits in Ana’s own queue, for that AI, as the work’s words, with the label it was pressed by');
  // Nobody's session waits for it here: the talk is up at once and says so, with its words and a way on.
  const talkOff = async (p) => until(async () => { await p.app.keyboard.press('Escape'); await p.app.waitForTimeout(400); return !(await p.app.locator('.tk').count()); }, 'the talk put away');
  const notYet = async (p, words) => { const t = await until(async () => { const x = await p.app.locator('.tk').textContent().catch(() => ''); return x.includes('Not picked up yet') && x.includes(words) ? x : null; }, 'sent where no AI hears it, the talk says so'); check(Boolean(t), 'sent where no AI hears it, the talk says so at once'); };
  await notYet(ana, A); await shot(ana.app, 'mobile-A-unheard'); await talkOff(ana);
  const door = ana.app.locator('.focus-say.door'), doorIs = async (is) => (await door.getAttribute('data-busy')) === is;
  // The button says it too, and is not at work.
  check(Boolean(await until(async () => /\. Not picked up yet$/.test(await door.getAttribute('aria-label')), 'how it stands, on the button over the same work')) && await doorIs(null), 'how it stands is on the same screen: ' + await door.getAttribute('aria-label'));
  await shot(ana.app, 'mobile-A-sent');
  const told = await ana.ai('take_ask', { id: sentA?.[1] });
  check(told.includes('The work proposed this') && told.includes('ask the person') && told.includes('They pressed: "Angle A"') && !told.includes('They said this'), 'her AI is told the work wrote the words, the control they pressed, and what they are for');
  // The AI that has it says at once how its work goes (take_ask with working): the line on the work says that, not that it is on it.
  const going = await ana.ai('take_ask', { id: sentA?.[1], working: 'On it — making the next chapter.' });
  check(going.includes('You told them where they said it: "On it — making the next chapter."'), 'her AI is told where its line is read: ' + going.slice(0, 120));
  check(Boolean(await until(() => doorIs('on'), 'the button over the work at work')) && /\. Claude is on it$/.test(await door.getAttribute('aria-label')), 'the button shows it is on it: ' + await door.getAttribute('aria-label'));
  await door.click(); check(Boolean(await until(async () => (await ana.app.locator('.tk').textContent()).includes('On it — making the next chapter.'), 'the working line in the talk')), 'and the talk says what her AI said of how its work goes'); await talkOff(ana);
  await shot(ana.app, 'mobile-A-working');

  // The longest a work may propose, in wide letters: whole, with nothing to scroll, on every size it may stand on.
  await ana.app.waitForTimeout(2200);
  await f.locator('#c').click();
  for (const [w, h] of [[390, 844], [320, 568], [844, 390], [669, 951]]) {
    await ana.app.setViewportSize({ width: w, height: h }); const p = await waitPill(ana);
    check(p.whole && on(p.box), `${LONG.length} wide letters stand whole at ${w}x${h}: ` + JSON.stringify(p.box));
    if (w === 390 || w === 844) await shot(ana.app, `mobile-long-${w}`);
  }
  await ana.app.setViewportSize({ width: 390, height: 844 }); await ana.app.waitForTimeout(700);
  await ana.app.keyboard.press('Escape'); await gone(ana, 'Escape puts it away');

  // The AI on the sheet is gone as they press Send: it is said, and no other is sent to until they press that one.
  const as = (n) => createHash('sha256').update(n).digest('hex');
  sql(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_9', 'ChatGPT', '[]', 0);` + ['access', 'refresh'].map((k) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${as('second-' + k)}', '${k}', id, 'c_9', ${Date.now() + 3_600_000} FROM people WHERE email = '${ana.email}';`).join(' '));
  await ana.play(pageA); const g = await frameIn(ana, pageA); await ana.app.waitForTimeout(1000);
  await g.locator('#b').click(); const first = /^Send to (\w+)/.exec((await waitPill(ana)).name)?.[1], other = first === 'Claude' ? 'ChatGPT' : 'Claude';
  sql(`UPDATE app_tokens SET expires_at = 1 WHERE app_id = '${first === 'Claude' ? 'c_1' : 'c_9'}' AND person_id = (SELECT id FROM people WHERE email = '${ana.email}');`);
  const before = posts.length; await press(ana, 'Send');
  await until(async () => (await pillOf(ana).textContent()).includes(`${first} is not connected`), 'the AI that is gone is said');
  check(eq((await waitPill(ana)).said, [B, `${first} is not connected`, other]), 'with the other AI for them to choose');
  await shot(ana.app, 'mobile-gone');
  await press(ana, other); check((await waitPill(ana)).name === `Send to ${other}: Angle B`, 'pressed, that one is on the sheet, and nothing has gone to it');
  check(posts.length === before + 1 && posts.at(-1).to === first, 'the one that was gone is the only one tried');
  await press(ana, 'Send'); await gone(ana, 'sent to the one they chose');
  check(posts.at(-1).to === other, 'to the one they chose: ' + JSON.stringify(posts.at(-1)));
  await until(async () => /sent B ak_/.test(await logOf(g)), 'the page sees B resolve'); await talkOff(ana);

  // A page's own automation, with no tap of the person's: refused in the bridge, or at most shown and never posted.
  await ana.app.waitForTimeout(5200);
  const count = posts.length, pAuto = g.evaluate(() => window.tiffin.ask('not a tap').then(() => 'sent', (e) => e.code));
  await ana.app.waitForTimeout(800);
  if (await pillOf(ana).count()) { await cancel(ana); await gone(ana, 'the scripted sheet closed'); check(await pAuto === 'CANCELLED', 'a scripted ask only stands'); } else check(await pAuto === 'NO_GESTURE', 'a scripted ask is refused in the bridge');
  check(posts.length === count, 'nothing scripted was ever posted');

  // ---- Ben, at a desk, on Ana’s public link: his ask belongs to him and reaches only his own AI.
  await ana.j(`/api/pages/${pageA}/remixable`, 'POST', { on: true });
  const lk = (await ana.j(`/api/pages/${pageA}/link`, 'POST', {})).key;
  const benPosts = postsTo(ben, pageA);
  await ben.app.goto(`${BASE}/?p=${pageA}&k=${encodeURIComponent(lk)}`);
  await until(async () => (await ben.stage())?.id === pageA, `${pageA} on Ben's stage`);
  await until(() => ben.app.evaluate(() => { const o = document.getElementById('opening'); return !o || getComputedStyle(o).display === 'none' || getComputedStyle(o).visibility === 'hidden'; }), 'the link\'s front lifted off it');
  const fb = await frameIn(ben, pageA);
  await ben.app.waitForTimeout(1000);
  await fb.locator('#a').click();
  const pillBen = await waitPill(ben);
  check(eq(pillBen.said, [A, 'Send']) && pillBen.name === 'Send to Claude: Angle A' && on(pillBen.box), 'the viewer sees the words and their own AI, at a desk: ' + JSON.stringify(pillBen.box));
  await shot(ben.app, 'desktop-viewer-A-pill');
  await press(ben, 'Send');
  await until(() => benPosts.length === 1, 'Ben’s one POST');
  const benAsk = /sent A (ak_[a-z0-9]{12})/.exec(await until(async () => { const t = await logOf(fb); return /sent A ak_/.test(t) ? t : null; }, 'Ben’s page sees its ask resolve'));
  await ben.app.waitForTimeout(300);
  await shot(ben.app, 'desktop-viewer-A-sent');
  check((await ben.ai('take_ask', {})).includes(benAsk?.[1] ?? 'never'), 'Ben’s own AI is the one told of Ben’s ask');
  check(!(await ana.j(`/api/pages/${pageA}/asks`)).mine.some((x) => x.id === benAsk?.[1]), 'the maker’s queue holds none of the viewer’s');

  // ---- Signed out: the way is signing in; back, the same sheet stands over the same work, and it has not sent itself.
  const ctxOut = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }), out = { app: await ctxOut.newPage(), name: 'signed-out' }, outPosts = postsTo(out, pageA);
  await out.app.goto(`${BASE}/?p=${pageA}&k=${encodeURIComponent(lk)}`);
  await until(() => out.app.evaluate(() => { const o = document.getElementById('opening'); return !o || getComputedStyle(o).display === 'none' || getComputedStyle(o).visibility === 'hidden'; }), 'the link\'s front lifted off it'); await out.app.waitForTimeout(1000);
  await (await frameIn(out, pageA)).locator('#b').click();
  check(eq((await waitPill(out)).said, [B, 'Sign in']), 'signed out, Sign in stands where Send does');
  await shot(out.app, 'mobile-signedout-pill');
  await press(out, 'Sign in'); await out.app.getByRole('button', { name: 'Continue as a test person' }).or(out.app.getByRole('link', { name: 'Continue as a test person' })).first().waitFor({ timeout: 8000 });
  await shot(out.app, 'mobile-signin');
  const go = (path, body) => out.app.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).ok, [path, body]);
  await go('/auth/test', {}); await go('/api/age', { year: 1990 }); await go('/api/join', {});
  const email = await out.app.evaluate(async () => (await (await fetch('/api/me')).json()).person.email);
  sql(['access', 'refresh'].map((k) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${as('out-' + k)}', '${k}', id, 'c_1', ${Date.now() + 3_600_000} FROM people WHERE email = '${email}';`).join(' '));
  await out.app.goto(BASE + '/');
  await frameIn(out, pageA); await until(async () => (await pillOf(out).count()) === 1 && (await waitPill(out)).off === false, 'the sheet back over the same work');
  check(eq((await waitPill(out)).said, [B, 'Send']) && outPosts.length === 0, 'signed in, the same words wait for their Send, and nothing sent itself');
  await shot(out.app, 'mobile-signedin-back');
  await press(out, 'Send'); await until(() => outPosts.length === 1, 'their own Send'); check(outPosts[0].words === B, 'sends them');
  await ctxOut.close();

  // ---- Signed in with no AI connected: Connect stands where Send does.
  const ctxNo = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'light' }), no = { app: await ctxNo.newPage(), name: 'no-ai' }, noPosts = postsTo(no, pageA);
  const join = (path, body) => no.app.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).ok, [path, body]);
  await no.app.goto(BASE + '/'); await join('/auth/test', {}); await join('/api/age', { year: 1990 }); await join('/api/join', {});
  await no.app.goto(`${BASE}/?p=${pageA}&k=${encodeURIComponent(lk)}`);
  const fn = await frameIn(no, pageA);
  await no.app.waitForTimeout(1000);
  await fn.locator('#a').click(); await until(async () => eq((await waitPill(no)).said, [A, 'Connect']), 'no AI: Connect stands where Send does');
  await shot(no.app, 'mobile-noai-pill');
  check(noPosts.length === 0, 'nothing is posted when no AI is connected');
  // They go to connect one and come back with it: the same words stand over the same work, and wait for their Send.
  await press(no, 'Connect'); await until(async () => (await pillOf(no).count()) === 0, 'the sheet gives way to it');
  const mail = await no.app.evaluate(async () => (await (await fetch('/api/me')).json()).person.email);
  sql(['access', 'refresh'].map((k) => `INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) SELECT '${as('no-' + k)}', '${k}', id, 'c_1', ${Date.now() + 3_600_000} FROM people WHERE email = '${mail}';`).join(' '));
  await no.app.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
  await until(async () => (await pillOf(no).count()) === 1, 'the sheet back, now that an AI is there', 20000); check(eq((await waitPill(no)).said, [A, 'Send']) && noPosts.length === 0, 'what they were about to say waits for their Send'); await shot(no.app, 'mobile-noai-back');
  // Two days with nobody: told once, with a way to say it again.
  await press(no, 'Send'); await notYet(no, A); await talkOff(no);
  sql(`UPDATE asks SET at = at - ${49 * 3_600_000}, told_at = NULL WHERE person_id = (SELECT id FROM people WHERE email = '${mail}');`);
  await no.app.reload(); await frameIn(no, pageA); await until(() => no.app.evaluate(() => { const o = document.getElementById('opening'); return !o || getComputedStyle(o).display === 'none' || getComputedStyle(o).visibility === 'hidden'; }), 'the front lifted off it'); await no.app.waitForTimeout(1500);
  check(/\. Not picked up$/.test(await no.app.locator('.focus-say.door').getAttribute('aria-label')), 'after two days the button says it was not picked up'); await shot(no.app, 'mobile-two-days');
  await no.app.locator('.focus-say.door').click(); await no.app.getByRole('button', { name: 'Try again' }).waitFor(); await no.app.waitForTimeout(700); check(await no.app.locator('.tk-hand p').textContent() === 'Not picked up' && (await no.app.locator('.tk').textContent()).includes(A) && !(await no.app.locator('.tk').textContent()).includes('stopped'), 'pressed after it was seen, the talk opens on it'); await shot(no.app, 'mobile-two-days-talk');
  const states = () => no.app.evaluate(async ([id, k]) => (await (await fetch(`/api/pages/${id}/asks?k=${k}`)).json()).mine.map((a) => [a.state, a.words, Boolean(a.seen)]), [pageA, encodeURIComponent(lk)]);
  await no.app.getByRole('button', { name: 'Try again' }).click(); await until(async () => eq((await states()).map((x) => x[0]), ['waiting', 'failed']), 'said again'); check(eq(await states(), [['waiting', A, false], ['failed', A, true]]), 'Try again says the same words anew, and the old one was told once');
  await ctxNo.close();

  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw on the page: ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
