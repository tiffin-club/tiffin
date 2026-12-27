// tiffin.ask() end to end (Step 1): a page's A and B buttons propose words, the app shows the exact words in a one-tap pill,
// Cancel posts nothing, Send posts /api/pages/{id}/asks as the viewer to their own AI, a second tap within cooldown is held
// off, the same words dedupe, and a viewer who is not the maker queues only their own AI. Signed-out and no-AI viewers see
// why Send is off and nothing is sent. Runs on the real worker (wrangler dev, local D1/R2).
//   vite build && node tests/page-ask.e2e.mjs        (SHOTS=<dir> to keep screenshots)
import { check, two, until } from './two.mjs';

const A = 'Angle A · Deep-dive Photo #21 — Make the next Line chapter of "Today\'s Acorn — Morning Run" from this angle.';
const B = "Angle B · Focus on Today's Habit — Make the next Line chapter of \"Today's Acorn — Morning Run\" from this angle.";

const acorn = (name, ground, ink) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${name}</title>
<style>html,body{margin:0;height:100%;background:${ground};color:${ink};font:600 16px/1.2 ui-sans-serif,system-ui,sans-serif}main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:16px;padding:96px 24px 0;box-sizing:border-box;text-align:center}h1{font:600 28px Georgia,serif;margin:0 0 16px}.choice{width:min(320px,100%);min-height:56px;padding:12px 20px;border-radius:999px;border:1px solid currentColor;background:none;color:inherit;font:inherit;font-size:17px;text-align:left;cursor:pointer}#log{margin:16px 0 0;font:500 13px/1.4 ui-monospace,monospace;opacity:.72;white-space:pre-wrap;max-width:320px}</style></head>
<body><main><h1>${name}</h1>
<button class="choice" id="a" type="button">A · Angle A — Deep-dive Photo #21</button>
<button class="choice" id="b" type="button">B · Angle B — Focus on Today's Habit</button>
<p id="log" aria-live="polite">ready</p></main>
<script>
(function () {
  var words = { A: ${JSON.stringify(A)}, B: ${JSON.stringify(B)} }, log = document.getElementById('log');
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
const waitPill = async (p) => { await pillOf(p).waitFor({ timeout: 5000 }); return pillOf(p).evaluate((el) => ({ text: el.textContent ?? '', disabled: el.querySelector('.page-ask-send')?.disabled ?? null, send: el.querySelector('.page-ask-send')?.textContent ?? null, label: el.querySelector('.page-ask-label')?.textContent ?? null, to: el.querySelector('.page-ask-to')?.textContent ?? null, box: (() => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; })() })); };

try {
  connect(ana); connect(ben);
  const pageA = await put(ana, "Today's Acorn — tiffin.ask", acorn("Today's Acorn", '#F4EAD8', '#23405C'));
  check(/^pg_/.test(pageA), 'a page of Ana’s is up: ' + pageA);

  // ---- Ana, on a phone, on her own page: Angle A cancelled, then A sent, then B sent, on the same page.
  const posts = postsTo(ana, pageA);
  await ana.play(pageA);
  const f = await frameIn(ana, pageA);
  await ana.app.waitForTimeout(700);
  check(await f.evaluate(() => window.tiffinOnStage === true), 'the page is on stage in Focus, with the bridge');

  // A, once, to see the pill and Cancel it: nothing is posted before the person taps Send.
  await f.locator('#a').click();
  const pillA = await waitPill(ana);
  check(pillA.text.includes(A) && pillA.label === 'Angle A', 'A shows the exact Angle A words and its label: ' + JSON.stringify(pillA.label));
  check(/your own AI/i.test(pillA.to ?? '') && /not the page's maker/i.test(pillA.to ?? '') && /Claude/.test(pillA.to ?? ''), 'the pill says whose AI it goes to, never the maker’s: ' + pillA.to);
  check(pillA.disabled === false && pillA.send === 'Send' && pillA.box.h >= 100 && pillA.box.left >= 0 && pillA.box.right <= pillA.box.vw && pillA.box.bottom <= pillA.box.vh, 'the pill is on a phone screen, Send is live: ' + JSON.stringify(pillA.box));
  check(posts.length === 0, 'the page’s message alone posts nothing');
  await shot(ana.app, 'mobile-A-pill');
  await ana.app.locator('.page-ask-cancel').click();
  await until(async () => (await pillOf(ana).count()) === 0, 'the pill closed on Cancel');
  await until(async () => (await logOf(f)).includes('error A CANCELLED'), 'the page is told it was cancelled');
  check(posts.length === 0, 'Cancel posts nothing');

  // Twice in a row inside the cooldown: the second tap is refused (COOLDOWN) and no second pill stacks up.
  await f.locator('#a').click();
  await until(async () => (await logOf(f)).includes('error A COOLDOWN'), 'COOLDOWN on a second tap right after Cancel');
  check((await pillOf(ana).count()) === 0 && posts.length === 0, 'no pill and no post inside the cooldown');
  await ana.app.waitForTimeout(2200);

  // A again: Send fires exactly one POST with A's words.
  await f.locator('#a').click();
  await waitPill(ana);
  await ana.app.locator('.page-ask-send').click();
  await until(async () => (await pillOf(ana).count()) === 0, 'the pill closed after Send');
  await until(() => posts.length === 1, 'one POST of A');
  check(posts[0]?.words === A, 'the POST carries Angle A’s exact words: ' + JSON.stringify(posts[0]));
  const sentA = /sent A (ak_[a-z0-9]{12})/.exec(await until(async () => { const t = await logOf(f); return /sent A ak_/.test(t) ? t : null; }, 'the page sees tiffin.ask resolve'));
  check(Boolean(sentA), 'tiffin.ask() resolves with the ask id: ' + sentA?.[1]);
  const mineA = (await ana.j(`/api/pages/${pageA}/asks`)).mine;
  check(mineA.length === 1 && mineA[0].words === A && mineA[0].id === sentA?.[1] && mineA[0].state === 'waiting', 'the ask is in Ana’s own queue on the page: ' + JSON.stringify(mineA[0]?.words));
  await shot(ana.app, 'mobile-A-sent');

  // B is its own payload: no stale A words, its own label, its own POST.
  await ana.app.waitForTimeout(2200);
  await f.locator('#b').click();
  const pillB = await waitPill(ana);
  check(pillB.text.includes(B) && !pillB.text.includes('Angle A ·') && pillB.label === 'Angle B', 'B shows Angle B’s words and label, never A’s stale words');
  await shot(ana.app, 'mobile-B-pill');
  await ana.app.locator('.page-ask-send').click();
  await until(async () => (await pillOf(ana).count()) === 0, 'the pill closed after B’s Send');
  await until(() => posts.length === 2, 'a second, distinct POST of B');
  check(posts[1]?.words === B && posts[0]?.words === A, 'B’s POST carries B’s words, distinct from A’s');
  const sentB = /sent B (ak_[a-z0-9]{12})/.exec(await until(async () => { const t = await logOf(f); return /sent B ak_/.test(t) ? t : null; }, 'the page sees B resolve'));
  check(Boolean(sentB) && sentB?.[1] !== sentA?.[1], 'B is its own ask id: ' + sentB?.[1]);
  const both = (await ana.j(`/api/pages/${pageA}/asks`)).mine;
  check(both.length === 2 && new Set(both.map((x) => x.id)).size === 2, 'two asks wait for Ana’s own AI, A and B, never merged');
  await shot(ana.app, 'mobile-B-sent');

  // The same B tapped again after the cooldown: answered with the ask it already made, no third POST.
  await ana.app.waitForTimeout(2200);
  await f.locator('#b').click();
  await until(async () => (await logOf(f)).includes(`sent B ${sentB?.[1]}`), 'the same words resolve to the same ask');
  check((await pillOf(ana).count()) === 0 && posts.length === 2, 'the same words within DEDUPE_MS post nothing more');

  // A page's own automation, with no tap of the person's: refused in the bridge (NO_GESTURE), or at most shown and cancelled — never posted.
  await ana.app.waitForTimeout(5200);
  const pAuto = f.evaluate(() => window.tiffin.ask('not a tap').then(() => 'sent', (e) => e.code));
  await ana.app.waitForTimeout(500);
  if (await pillOf(ana).count()) {
    check(posts.length === 2, 'a scripted ask posts nothing before the person taps');
    await ana.app.locator('.page-ask-cancel').click();
    await until(async () => (await pillOf(ana).count()) === 0, 'the scripted pill closed on Cancel');
    const auto = await pAuto;
    check(auto === 'CANCELLED', 'a scripted ask is refused once cancelled: ' + auto);
  } else {
    const auto = await pAuto;
    check(auto === 'NO_GESTURE', 'a scripted ask with no recent tap is refused in the bridge: ' + auto);
  }
  check(posts.length === 2, 'nothing scripted was ever posted');
  await ana.app.waitForTimeout(400);

  // ---- Ben, at a desk, on Ana’s public link: his ask belongs to him and reaches only his own AI.
  await ana.j(`/api/pages/${pageA}/remixable`, 'POST', { on: true });
  const lk = (await ana.j(`/api/pages/${pageA}/link`, 'POST', {})).key;
  check(typeof lk === 'string' && lk.length > 8, 'Ana’s work has a public link key');
  const benPosts = postsTo(ben, pageA);
  await ben.app.goto(`${BASE}/?p=${pageA}&k=${encodeURIComponent(lk)}`);
  await until(async () => (await ben.stage())?.id === pageA, `${pageA} on Ben's stage`);
  await until(() => ben.app.evaluate(() => { const o = document.getElementById('opening'); return !o || getComputedStyle(o).display === 'none' || getComputedStyle(o).visibility === 'hidden'; }), 'the link\'s front lifted off it');
  const fb = await frameIn(ben, pageA);
  await ben.app.waitForTimeout(1000);
  await fb.locator('#a').click();
  await ben.app.waitForTimeout(400);
  check(!/error/.test(await logOf(fb)), 'Ben’s tap reaches tiffin.ask() (no error in the page): ' + await logOf(fb));
  const pillBen = await waitPill(ben);
  check(pillBen.text.includes(A) && pillBen.label === 'Angle A' && /Claude/.test(pillBen.to ?? '') && /your own AI/i.test(pillBen.to ?? ''), 'the viewer sees the exact words and that it goes to their own AI: ' + pillBen.to);
  check(pillBen.box.left >= 0 && pillBen.box.right <= pillBen.box.vw, 'the pill stands on a desktop screen: ' + JSON.stringify(pillBen.box));
  await shot(ben.app, 'desktop-viewer-A-pill');
  await ben.app.locator('.page-ask-send').click();
  await until(() => benPosts.length === 1, 'Ben’s one POST');
  check(benPosts[0]?.words === A, 'Ben’s POST carries Angle A’s words');
  const benAsk = /sent A (ak_[a-z0-9]{12})/.exec(await until(async () => { const t = await logOf(fb); return /sent A ak_/.test(t) ? t : null; }, 'Ben’s page sees its ask resolve'));
  check(Boolean(benAsk), 'Ben’s page resolves with his ask id: ' + benAsk?.[1]);
  await ben.app.waitForTimeout(300);
  await shot(ben.app, 'desktop-viewer-A-sent');
  // Ben's own AI takes it; Ana's AI never hears of Ben's ask id, nor does Ana’s own list gain it.
  check((await ben.ai('take_ask', {})).includes(benAsk?.[1] ?? 'never'), 'Ben’s own AI is the one told of Ben’s ask');
  check(!(await ana.ai('take_ask', {})).includes(benAsk?.[1] ?? 'never'), 'Ana’s AI is told nothing of the viewer’s ask');
  const anaMine = (await ana.j(`/api/pages/${pageA}/asks`)).mine;
  check(anaMine.length === 2 && !anaMine.some((x) => x.id === benAsk?.[1]), 'the maker’s queue holds only her own two asks, not the viewer’s');

  // ---- A signed-out viewer on the same public link: the pill says to sign in, Send is off, nothing is posted.
  const ctxOut = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }), out = await ctxOut.newPage(), outPosts = [];
  out.on('request', (r) => { if (r.method() === 'POST' && r.url().includes(`/api/pages/${pageA}/asks`)) outPosts.push(r.url()); });
  await out.goto(`${BASE}/?p=${pageA}&k=${encodeURIComponent(lk)}`);
  const fo = await frameIn({ app: out, name: 'signed-out' }, pageA);
  await out.waitForTimeout(700);
  await fo.locator('#b').click();
  await out.locator('.page-ask').waitFor({ timeout: 5000 });
  const pillOut = await out.locator('.page-ask').evaluate((el) => ({ text: el.textContent ?? '', disabled: el.querySelector('.page-ask-send')?.disabled ?? null, to: el.querySelector('.page-ask-to')?.textContent ?? null }));
  check(pillOut.disabled === true && /Sign in/i.test(pillOut.to ?? '') && /nothing goes to the page's maker/i.test(pillOut.to ?? ''), 'signed out: Send is off and the pill says to sign in: ' + pillOut.to);
  await shot(out, 'mobile-signedout-pill');
  await out.locator('.page-ask-cancel').click();
  await out.locator('.page-ask').waitFor({ state: 'detached' });
  await out.waitForTimeout(300);
  check(outPosts.length === 0, 'nothing is posted for a signed-out viewer');
  await ctxOut.close();

  // ---- A signed-in viewer with no AI connected: Send is off, Connect is offered, nothing is posted to anyone.
  const ctxNo = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' }), no = await ctxNo.newPage(), noPosts = [];
  no.on('request', (r) => { if (r.method() === 'POST' && r.url().includes(`/api/pages/${pageA}/asks`)) noPosts.push(r.url()); });
  const as = (path, body) => no.evaluate(async ([p, b]) => (await fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) })).ok, [path, body]);
  await no.goto(BASE + '/'); await as('/auth/test', {}); await as('/api/age', { year: 1990 }); await as('/api/join', {});
  await no.goto(`${BASE}/?p=${pageA}&k=${encodeURIComponent(lk)}`);
  const fn = await frameIn({ app: no, name: 'no-ai' }, pageA);
  await no.waitForTimeout(1000);
  await fn.locator('#a').click();
  await no.locator('.page-ask').waitFor({ timeout: 5000 });
  await until(async () => { const d = await no.locator('.page-ask-send').isDisabled(); const c = await no.locator('.page-ask-connect').count(); return d && c === 1; }, 'no AI: Send off and Connect offered');
  const pillNo = await no.locator('.page-ask').evaluate((el) => ({ to: el.querySelector('.page-ask-to')?.textContent ?? '', label: el.querySelector('.page-ask-label')?.textContent ?? '' }));
  check(/No AI connected/i.test(pillNo.to) && /nothing goes to the page's maker/i.test(pillNo.to), 'no AI connected: the pill says so clearly: ' + pillNo.to);
  await shot(no, 'mobile-noai-pill');
  check(noPosts.length === 0, 'nothing is posted when no AI is connected');
  await ctxNo.close();

  check(ana.errors.length === 0 && ben.errors.length === 0, 'nothing threw on the page: ' + [...ana.errors, ...ben.errors].join('; '));
} finally { await done(); }
