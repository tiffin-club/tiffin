// Tiffin TV paired with a phone, end to end, on the real worker (wrangler dev, its own local D1/R2 — tests/two.mjs):
//   vite build && node tests/tv-pair.e2e.mjs        (PW_CHROME=<chromium> where the cached one is elsewhere; SHOTS=<dir>)
//
// Two sets — 1920×1080 lying down and 1080×1920 standing upright on the rotating stand — and one phone at 390×844:
//  - the TV gate asks the app for a 4-digit code (POST /api/tv/pair) and draws its QR at the phone's /tv/pair?c=XXXX;
//  - the signed-in phone opens that address, claims the code (POST /api/tv/pair/claim), and the TV's gate closes by
//    itself onto its person's Mine shelf (GET /api/tv/feed?tab=mine with the set's bearer token); ▲ at the first row
//    turns it between Mine and 공개 Lounge;
//  - the phone's remote pad drives the set for real: one tap on Mine opens the work on the TV, ⏯ pauses and plays it,
//    next and prev move along the shelf's channel list, and what the phone shows as playing is what the TV reports
//    (POST /api/tv/playing → GET /api/tv/state);
//  - the phone leaves an @agent ask on the work the TV is playing (POST /api/pages/{id}/asks, the app's own Ask); an AI
//    of hers takes it and sends a new revision, and both the TV ("새 수정본이 도착했어요") and the phone see it arrive.
import { check, two, until, work } from './two.mjs';

const { BASE, browser, sql, ana, ben, connect, put, done } = await two(8841);
try {
  // A browser asks for /favicon.ico by itself and this app has none: not an error of the app.
  const errorsOf = (page, bag) => {
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) bag.push('console: ' + m.text()); });
    page.on('pageerror', (e) => bag.push('pageerror: ' + e.message));
    page.on('response', (r) => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) bag.push(`http ${r.status()}: ${r.url()}`); });
  };
  const remote = (page, key, keyCode) => page.evaluate(([k, c]) => {
    const fire = (type) => { const e = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { get: () => c }); Object.defineProperty(e, 'which', { get: () => c }); window.dispatchEvent(e); };
    fire('keydown'); fire('keyup');
  }, [key, keyCode]);
  const shot = async (page, n) => { if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/tvp-${n}.png` }); } };

  // ---- the works: two of Ana's Mine, and one of Ben's in the public Lounge.
  const sea = work('Paper boats', '#F4EAD8', '#23405C'), dusk = work('Paper boats at dusk', '#C9603C', '#FFF1DC'), harbour = work('Night harbour', '#10243A', '#F3E9D2');
  const boats = await put(ana, 'Paper boats', sea);
  const second = await put(ana, 'Paper boats at dusk', dusk);
  const loungePage = await put(ben, 'Night harbour', harbour);
  sql(`UPDATE pages SET lounge_at = ${Date.now()} WHERE id = '${loungePage}'`);
  check(/^pg_/.test(boats) && /^pg_/.test(second), 'two works of Mine are up, and one work in the Lounge');

  const tvErrors = [], phoneErrors = [];
  const phone = ana.app;
  phone.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) phoneErrors.push('console: ' + m.text()); });
  phone.on('pageerror', (e) => phoneErrors.push('pageerror: ' + e.message));
  phone.on('response', (r) => { if (r.status() >= 400 && !/favicon\.ico$/.test(r.url())) phoneErrors.push(`http ${r.status()}: ${r.url()}`); });

  // ---- 1920×1080: the gate, the code the app gave it, and the QR at /tv/pair?c=XXXX
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const tv = await tvCtx.newPage();
  errorsOf(tv, tvErrors);
  await tv.goto(BASE + '/tv', { waitUntil: 'domcontentloaded' });
  await tv.waitForSelector('.tv-gate', { timeout: 15000 });
  await until(() => tv.evaluate(() => document.querySelector('.tv-gate-status')?.getAttribute('data-pending') !== 'true'), 'the gate got its pairing code from the app');
  const code = await until(() => tv.evaluate(() => { const c = [...document.querySelectorAll('.tv-qr-code span')].map((s) => s.textContent).join(''); return /^\d{4}$/.test(c) ? c : null; }), 'the 4-digit code on the gate');
  const qrFor = await tv.evaluate(() => document.querySelector('.tv-qr-card .tv-qr-url')?.textContent ?? '');
  check(/\/tv\/pair\?c=\d{4}$/.test(qrFor) && qrFor.endsWith(code), 'the gate shows the app\'s code and the QR carries /tv/pair?c=XXXX: ' + qrFor);
  check((await tv.locator('.tv-qr path').getAttribute('d') ?? '').length > 500, 'the QR is drawn client-side (SVG path, no external image)');
  await shot(tv, '1-gate');

  // ---- the phone: signed in, it opens the QR's address and claims the code in one tap
  await phone.goto(`${BASE}/tv/pair?c=${code}`, { waitUntil: 'domcontentloaded' });
  await phone.waitForSelector('.tvp .tvp-claim', { timeout: 8000 });
  const shownCode = await phone.evaluate(() => [...document.querySelectorAll('.tvp-code span')].map((s) => s.textContent).join(''));
  check(shownCode === code, 'the phone shows the same 4 digits before connecting: ' + shownCode);
  const claimBox = await phone.locator('.tvp-claim').boundingBox();
  check(claimBox && claimBox.height >= 44, '이 TV 연결하기 is a finger\'s target (≥44px): ' + Math.round(claimBox?.height ?? 0));
  await shot(phone, '2-claim');
  await phone.locator('.tvp-claim').click();
  await phone.waitForSelector('.tvp-ctl', { timeout: 8000 });
  check((await phone.locator('.tvp-now-title').innerText()).includes('재생 중인 작품이 없어요'), 'claimed: the phone is the controller, and the TV plays nothing yet');

  // ---- the TV's gate closes by itself, onto Mine
  await tv.waitForSelector('.tv-shelf', { timeout: 10000 });
  await until(() => tv.evaluate(() => document.querySelector('.tv-shelf-title h2')?.textContent === 'Mine' && document.querySelectorAll('.tv-card').length >= 2), 'the TV opened on Mine by itself with its cards');
  const mineTitles = await tv.evaluate(() => [...document.querySelectorAll('.tv-card .tv-card-title')].map((e) => e.textContent));
  check(mineTitles.includes('Paper boats') && mineTitles.includes('Paper boats at dusk'), 'the paired TV lists its person\'s Mine: ' + mineTitles.join(', '));
  check((await tv.locator('.tv-shelf-tab[aria-selected="true"]').innerText()).includes('Mine'), 'the shelf\'s Mine tab stands selected');
  await shot(tv, '3-mine-shelf');

  // ▲ at the first row turns it to the public Lounge and back
  await remote(tv, 'ArrowUp', 38);
  await until(() => tv.evaluate(() => document.querySelector('.tv-shelf-tab[aria-selected="true"]')?.textContent?.includes('공개 Lounge') && [...document.querySelectorAll('.tv-card .tv-card-title')].some((e) => e.textContent === 'Night harbour')), '▲ turns the shelf to 공개 Lounge');
  check(true, '▲ on the first row turns Mine ↔ 공개 Lounge (the Lounge lists the public work)');
  await remote(tv, 'ArrowUp', 38);
  await until(() => tv.evaluate(() => document.querySelector('.tv-shelf-title h2')?.textContent === 'Mine'), '▲ turns the shelf back to Mine');
  check(true, '▲ again back to Mine');

  // ---- the phone's Mine list: one tap sends a work to the TV
  await until(() => phone.locator('.tvp-mine-item').count().then((n) => n >= 2), 'the phone\'s Mine list');
  // Exact title: 'Paper boats' is a substring of its neighbour 'Paper boats at dusk'.
  const itemFor = (title) => phone.locator('.tvp-mine-item').filter({ has: phone.locator('.tvp-mine-title', { hasText: new RegExp('^' + title + '$') }) });
  const row = itemFor('Paper boats');
  await row.locator('.tvp-mine-send').click();
  await tv.waitForSelector('iframe.tv-frame', { timeout: 10000 });
  await until(() => tv.evaluate((id) => document.querySelector('iframe.tv-frame')?.getAttribute('src')?.includes('/play/' + id + '?'), boats), 'the TV plays the work the phone sent');
  const src1 = await tv.locator('iframe.tv-frame').getAttribute('src');
  check(src1.includes(`/play/${boats}?`) && src1.includes('tv=1'), 'one tap on Mine opens the work on the TV stage: ' + src1.split('?')[0]);
  check((await tv.locator('iframe.tv-frame').getAttribute('sandbox')) === 'allow-scripts allow-pointer-lock', 'the stage keeps the app\'s sandbox');
  await until(async () => (await phone.locator('.tvp-now-title').innerText()) === 'Paper boats' && (await phone.locator('.tvp-state').getAttribute('data-state')) === 'playing', 'the phone reads what the TV plays');
  check(true, 'the phone sees what the TV is playing (재생 중 · Paper boats)');
  await shot(tv, '4-stage');
  await shot(phone, '5-controller');

  // ---- ⏯ on the phone: the TV pauses and plays
  await phone.locator('.tvp-key[data-kind="playpause"]').click();
  await until(() => tv.evaluate(() => document.querySelector('.tv-paused')?.getAttribute('data-on') === 'true'), 'the TV paused by the phone');
  await until(async () => (await phone.locator('.tvp-state').getAttribute('data-state')) === 'paused', 'the phone says 일시정지');
  check(true, '⏯ on the phone pauses the TV, and the phone says 일시정지');
  await phone.locator('.tvp-key[data-kind="playpause"]').click();
  await until(() => tv.evaluate(() => document.querySelector('.tv-paused')?.getAttribute('data-on') === 'false'), 'the TV played again by the phone');
  check(true, '⏯ again plays it');

  // ---- ◀ 이전 · ▶ 다음: along the TV's channel list. Mine is newest first: [Paper boats at dusk, Paper boats], so
  // ◀ 이전 from Paper boats moves to the channel before it, and ▶ 다음 comes back.
  await phone.locator('.tvp-key[data-kind="prev"]').click();
  await until(() => tv.evaluate((id) => document.querySelector('iframe.tv-frame')?.getAttribute('src')?.includes('/play/' + id + '?'), second), 'prev moved the TV to the other channel');
  await until(async () => (await phone.locator('.tvp-now-title').innerText()) === 'Paper boats at dusk', 'the phone reads the channel it moved to');
  check(true, '◀ 이전 moved the TV to the channel before it (Paper boats at dusk), and the phone reads it');
  await phone.locator('.tvp-key[data-kind="next"]').click();
  await until(() => tv.evaluate((id) => document.querySelector('iframe.tv-frame')?.getAttribute('src')?.includes('/play/' + id + '?'), boats), 'next came back');
  await until(async () => (await phone.locator('.tvp-now-title').innerText()) === 'Paper boats', 'the phone reads Paper boats again');
  check(true, '▶ 다음 came back to Paper boats');

  // ---- @agent ask on what the TV is playing
  await phone.locator('#tvp-words').fill('Make the sea warmer, like dusk');
  await phone.locator('.tvp-ask-send').click();
  await until(() => phone.evaluate(() => document.querySelector('.tvp-ask-status')?.textContent?.includes('기다리는 중')), 'the ask is waiting for her AI');
  // The page's asks as the app itself reads them (GET /api/pages/{id}/asks, src/ask/asks.ts): the words whole, waiting.
  const asksOf = async () => phone.evaluate(async (id) => (await fetch('/api/pages/' + id + '/asks', { credentials: 'same-origin' })).json(), boats);
  const ask = await until(async () => { const a = (await asksOf()).mine?.[0]; return a && a.words === 'Make the sea warmer, like dusk' && a.state === 'waiting' ? a : null; }, 'the ask is kept on the page the TV plays (asks, state waiting)');
  check(/^ak_[a-z0-9]{12}$/.test(ask.id) && ask.page === boats, 'the @agent ask is kept on the page the TV plays: ' + ask.id);
  check((await phone.locator('#tvp-words').inputValue()) === '', 'the comment box empties after sending');
  await shot(phone, '6-asked');

  // ---- her AI takes it and sends a new revision: the TV and the phone both see it arrive
  connect(ana);
  const askId = ask.id;
  await ana.ai('take_ask', { id: askId });
  await until(() => phone.evaluate(() => document.querySelector('.tvp-ask-status')?.textContent?.includes('작업 중')), 'the phone says her AI is on it', 10_000);
  await ana.ai('update_page', { id: boats, ask: askId, html: work('Paper boats — dusk', '#C9603C', '#FFF1DC'), change_description: 'The sea at dusk' });
  await until(() => tv.evaluate(() => document.querySelector('.tv-toast')?.textContent?.includes('새 수정본이 도착했어요')), 'the TV says a new revision arrived', 15_000);
  check(true, 'the TV notices the new revision its agent sent (새 수정본이 도착했어요)');
  await until(() => phone.evaluate(() => document.querySelector('.tvp-state')?.textContent?.includes('새 수정본 도착')), 'the phone sees the revision too', 10_000);
  check(true, 'the phone sees the revision too (새 수정본 도착)');
  await shot(tv, '7-arrived');

  check(tvErrors.length === 0, 'TV: no console / page / HTTP errors' + (tvErrors.length ? ': ' + tvErrors.slice(0, 6).join(' | ') : ''));
  await tvCtx.close();

  // ---- 1080×1920 standing upright on the rotating stand: a second set pairs and plays the same way
  const uprightCtx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const upright = await uprightCtx.newPage();
  errorsOf(upright, tvErrors);
  await upright.goto(BASE + '/tv', { waitUntil: 'domcontentloaded' });
  await upright.waitForSelector('.tv-gate', { timeout: 15000 });
  await until(() => upright.evaluate(() => document.querySelector('.tv-gate-status')?.getAttribute('data-pending') !== 'true'), 'the upright set got its code');
  const code2 = await until(() => upright.evaluate(() => { const c = [...document.querySelectorAll('.tv-qr-code span')].map((s) => s.textContent).join(''); return /^\d{4}$/.test(c) ? c : null; }), 'the upright set\'s code');
  const gateBox = await upright.evaluate(() => { const q = document.querySelector('.tv-qr-card').getBoundingClientRect(), c = document.querySelector('.tv-gate-copy').getBoundingClientRect(); return { copyBottom: c.bottom, qrTop: q.top, qrLeft: q.left, qrRight: q.right }; });
  check(gateBox.copyBottom <= gateBox.qrTop + 1 && gateBox.qrLeft >= 54 - 1 && gateBox.qrRight <= 1080 - 54 + 1, 'portrait: the gate stacks (copy above QR) inside 5% (54 L/R): ' + JSON.stringify(gateBox));
  // A new QR scan: the phone opens the new code's address and claims the upright set.
  await phone.goto(`${BASE}/tv/pair?c=${code2}`, { waitUntil: 'domcontentloaded' });
  await phone.waitForSelector('.tvp .tvp-claim', { timeout: 8000 });
  await phone.locator('.tvp-claim').click();
  await phone.waitForSelector('.tvp-ctl', { timeout: 8000 });
  await upright.waitForSelector('.tv-shelf', { timeout: 10000 });
  await until(() => upright.evaluate(() => document.querySelector('.tv-shelf-title h2')?.textContent === 'Mine' && document.querySelectorAll('.tv-card').length >= 2), 'the upright TV closed its gate onto Mine');
  const colsPortrait = await upright.evaluate(() => { const tops = [...document.querySelectorAll('.tv-card')].slice(0, 3).map((c) => c.offsetTop); return { first: tops[0], second: tops[1], third: tops[2] }; });
  check(colsPortrait.first === colsPortrait.second && (colsPortrait.third === undefined || colsPortrait.third > colsPortrait.second), 'portrait: Mine shelf is 2 columns (two cards on one row): ' + JSON.stringify(colsPortrait));
  await shot(upright, '8-portrait-mine');
  await itemFor('Paper boats').locator('.tvp-mine-send').click();
  await upright.waitForSelector('iframe.tv-frame', { timeout: 10000 });
  await until(() => upright.evaluate((id) => document.querySelector('iframe.tv-frame')?.getAttribute('src')?.includes('/play/' + id + '?'), boats), 'the upright TV plays the work the phone sent');
  check(true, 'portrait: a tap on the phone plays the work on the upright set');
  await shot(upright, '9-portrait-stage');
  check(tvErrors.length === 0, 'upright TV: no console / page / HTTP errors' + (tvErrors.length ? ': ' + tvErrors.slice(0, 6).join(' | ') : ''));
  await uprightCtx.close();

  check(phoneErrors.length === 0, 'phone: no console / page / HTTP errors' + (phoneErrors.length ? ': ' + phoneErrors.slice(0, 6).join(' | ') : ''));
  console.log('\nTiffin TV pairing: all checks passed');
} finally {
  await done();
}
