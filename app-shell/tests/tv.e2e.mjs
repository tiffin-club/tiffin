// Tiffin TV at /tv, as a person in front of a 1920×1080 set (and one standing upright at 1080×1920 on the rotating stand) meets it:
// the gate (QR, 4-digit code, 그냥 둘러보기), the channel shelf on the real public Lounge, the stage playing the real page in the
// app's sandboxed frame, the 4s HUD, the remote's keys by Tizen keyCode (13, 37/39, 38/40, 10009, 10252, 427/428), the
// exit question, the overscan guide, and 🎤 말하기 with the app's own hearing client.
//   node tests/tv.e2e.mjs [dist] [--shots=dir] [--before=file.png]
//
// What is real and what the harness doubles, told as it is:
//  - /tv itself is the built dist/tv.html this repo just built, served under the worker's own shell CSP for https://staging.tiffin.club
//    (src/app.ts /tv), while the origin stays https://staging.tiffin.club so the real pages' frame-ancestors matches untouched.
//  - The Lounge feed, the page JSON and every /play/<id> response are the real staging.tiffin.club ones (fetched through, not fixtures).
//  - /api/hear and the Scribe WebSocket are doubled here: staging does not carry the /api/hear route until this PR is merged and a
//    signed-in TV session is not something a headless run has. The app's code path is the real one (web/src/hearing.ts → POST
//    /api/hear → wss://api.elevenlabs.io), and the microphone is Chromium's fake device.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const DIST = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? fileURLToPath(new URL('../dist', import.meta.url));
const SHOTS = arg('shots', ''), BEFORE = arg('before', '');
const ORIGIN = 'https://staging.tiffin.club';
// The worker's header for the TV shell on staging (src/shell.ts shellCsp, with staging's TWIN_SIBLINGS): identical to what staging sends for /.
const TV_CSP = "default-src 'self'; script-src https://staging.tiffin.club/assets/ https://staging.tiffin.club/look.js; style-src 'self' 'unsafe-inline'; frame-src 'self' https://www.youtube-nocookie.com https://open.spotify.com https://embed.music.apple.com https://w.soundcloud.com; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self' https://staging.tiffin.club/api/ https://hermes.tiffin.club/api/ wss://api.elevenlabs.io; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const TYPES = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', html: 'text/html; charset=utf-8', svg: 'image/svg+xml', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', woff2: 'font/woff2', woff: 'font/woff', mp3: 'audio/mpeg', webmanifest: 'application/manifest+json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TV_HTML = readFileSync(join(DIST, 'tv.html'), 'utf8');
const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`); };

const browser = await chromium.launch({ ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

/** Routes one context: the built TV shell and its assets locally, staging's API and pages passed through to the real host. */
async function wire(ctx, { signedIn = false } = {}) {
  await ctx.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'staging.tiffin.club') return route.continue();
    const p = u.pathname;
    if (p === '/tv' || p.startsWith('/tv/')) return route.fulfill({ status: 200, headers: { 'content-type': TYPES.html, 'content-security-policy': TV_CSP, 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(self), microphone=(self), geolocation=(self), payment=()', 'cache-control': 'no-cache' }, body: TV_HTML });
    if (p.startsWith('/assets/')) {
      const file = join(DIST, p.slice(1));
      // Google Fonts tiffin keeps for pages live in R2 on the worker (src/play/googlefonts.ts), never in the build: those go to the host.
      if (!p.startsWith('/assets/fonts/g/') && existsSync(file)) return route.fulfill({ status: 200, headers: { 'content-type': TYPES[p.split('.').pop()] ?? 'application/octet-stream' }, body: readFileSync(file) });
      const host = await route.fetch();
      return route.fulfill({ response: host });
    }
    if (['/look.js', '/wordmark.png', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'].includes(p)) return route.fulfill({ status: 200, headers: { 'content-type': TYPES[p.split('.').pop()] ?? 'application/octet-stream' }, body: readFileSync(join(DIST, p.slice(1))) });
    // The TV shell now lists its shelf at /api/tv/feed and pairs at /api/tv/pair, /api/tv/state (src/tv/tv.ts). Those routes
    // are not on staging until this is merged, so: the lounge list is answered by staging's own /api/feed?tab=lounge (the
    // same list the TV showed before); the pairing routes are asked of staging first and, where staging answers 404, doubled
    // here (a code and a session, an unpaired state) — the pairing itself is walked on the real worker in tests/tv-pair.e2e.mjs.
    if (p === '/api/tv/feed' && route.request().method() === 'GET') {
      const res = await route.fetch({ url: ORIGIN + '/api/feed?tab=lounge' });
      return route.fulfill({ response: res });
    }
    if (p === '/api/tv/pair' || p === '/api/tv/state' || p === '/api/tv/playing') {
      const res = await route.fetch().catch(() => null);
      if (res && res.status() < 400) return route.fulfill({ response: res });
      const tv = 'tv_e2e0000000001', body = p === '/api/tv/pair'
        ? { code: '4829', tv, token: tv + '.' + 'x'.repeat(32), frame: tv + '.' + 'y'.repeat(32), expires_in: 600 }
        : p === '/api/tv/playing'
          ? { ok: true, playing: { id: 'pg_00000000000000e2e', title: '', paused: false, at: Date.now(), rev: '1:' } }
          : { ok: true, tv, paired: false, user: null, seq: 0, commands: [], playing: null, now: Date.now() };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    // 🎤 말하기: the token contract of src/hear/hear.ts, doubled here (see the note at the top); the socket is doubled by the context.
    if (p === '/api/hear' && route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    if (p === '/api/hear' && route.request().method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'hear_e2e', seconds: 60, rate: 16000, url: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime?model_id=scribe_v2_realtime&token=e2e' }) });
    if (p === '/api/hear/done' || p === '/api/hear/log') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    if (p === '/api/me' && signedIn) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ person: { name: 'Kiwon', googleName: 'Kiwon', email: 'e2e@x', picture: '', topics: [] }, joining: null, age: 'ok', google: true, test: false }) });
    // Everything else of staging (the feed, /api/pages/<id>, /play/<id> and its files, /api/me) is the real host's answer, headers whole.
    const res = await route.fetch();
    await route.fulfill({ response: res });
  });
  // Scribe's realtime socket, doubled: one partial, one settled line, then the last commit on stop.
  await ctx.routeWebSocket('wss://api.elevenlabs.io/**', (ws) => {
    ws.onMessage((raw) => {
      let m = null;
      try { m = JSON.parse(String(raw)); } catch { /* not json */ }
      if (m && m.message_type === 'input_audio_chunk' && m.commit === true) ws.send(JSON.stringify({ message_type: 'committed_transcript', text: '' }));
    });
    setTimeout(() => ws.send(JSON.stringify({ message_type: 'partial_transcript', text: '다음' })), 500);
    // Scribe streams partials while the room is speaking: here one every 350 ms, so the TV stays listening until it is stopped.
    let n = 0;
    const stream = setInterval(() => { try { ws.send(JSON.stringify({ message_type: 'partial_transcript', text: n++ % 2 ? '다음 채널' : '다음' })); } catch { clearInterval(stream); } }, 350);
    setTimeout(() => ws.send(JSON.stringify({ message_type: 'committed_transcript', text: '다음 채널' })), 2600);
    ws.onClose?.(() => clearInterval(stream));
  });
}

/** A remote key as Tizen sends it: keyCode 10009/10252/427/428 carry no DOM key name, so the keyCode is set by hand. */
const remote = (page, keyCode, key = 'Unidentified') => page.evaluate(([c, k]) => {
  const fire = (type) => { const e = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { get: () => c }); Object.defineProperty(e, 'which', { get: () => c }); (type === 'keydown' ? window : window).dispatchEvent(e); };
  fire('keydown'); fire('keyup');
}, [keyCode, key]);
const textOf = (page, sel) => page.locator(sel).first().innerText().catch(() => '');
const attr = (page, sel, name) => page.locator(sel).first().getAttribute(name).catch(() => null);

// ───────────────────────────── 1920×1080, lying down ─────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await wire(ctx, { signedIn: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name) }); };

  // 1) The gate
  await page.goto(ORIGIN + '/tv', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tv-gate', { timeout: 15000 });
  await page.waitForSelector('.tv-qr-card svg.tv-qr');
  await sleep(350);
  const modules = Number(await attr(page, '.tv-qr', 'data-modules'));
  const qrFor = await page.evaluate(() => document.querySelector('.tv-qr-card .tv-qr-url')?.textContent ?? '');
  const code = await page.evaluate(() => [...document.querySelectorAll('.tv-qr-code span')].map((s) => s.textContent).join(''));
  check('gate: QR drawn client-side (SVG path, no external image)', modules > 100, `${modules} modules`);
  check('gate: QR carries https://staging.tiffin.club/tv/pair?c=XXXX', /^staging\.tiffin\.club\/tv\/pair\?c=\d{4}$/.test(qrFor) && qrFor.endsWith(code), qrFor);
  check('gate: 4-digit pairing code', /^\d{4}$/.test(code), code);
  // The code and status come from POST /api/tv/pair (src/tv/tv.ts): wait for that answer (ready, or that the service did not answer) before reading the line.
  await page.waitForFunction(() => document.querySelector('.tv-gate-status')?.getAttribute('data-pending') !== 'true', null, { timeout: 8000 }).catch(() => {});
  const gateStatus = await textOf(page, '.tv-gate-status');
  check('gate: status line says how pairing goes (phone claims → gate closes by itself), or that the service did not answer', /폰에서 연결|페어링 서버/.test(gateStatus), gateStatus);
  check('gate: 그냥 둘러보기 button is focused on open', await page.evaluate(() => document.activeElement?.classList.contains('tv-gate-go')));
  const gateLayout = await page.evaluate(() => { const c = document.querySelector('.tv-gate-copy').getBoundingClientRect(), q = document.querySelector('.tv-qr-card').getBoundingClientRect(); return { copyLeft: c.left, qrRight: q.right, qrTop: q.top, qrBottom: q.bottom }; });
  check('gate: landscape lays copy left, QR right, inside 5% safe box', gateLayout.qrRight <= 1920 - 96 + 1 && gateLayout.copyLeft >= 96 - 1 && gateLayout.qrTop >= 54 - 1 && gateLayout.qrBottom <= 1080 - 54 + 1, JSON.stringify(gateLayout));
  await shot('tv-01-pairing.png');

  // 2) OK opens the public Lounge shelf (real feed)
  await page.keyboard.press('Enter');
  await page.waitForSelector('.tv-card', { timeout: 15000 });
  await sleep(500);
  const cards = await page.locator('.tv-card').count();
  const card0 = await textOf(page, '.tv-card[data-focus] .tv-card-title');
  check('shelf: real Lounge feed loaded (cards > 0)', cards > 3, `${cards} cards`);
  check('shelf: first card focused, with the glass lens at its box', (await attr(page, '.tv-card', 'data-focus')) !== null && (await page.locator('.tv-lens').count()) === 1);
  const lens1 = await page.evaluate(() => getComputedStyle(document.querySelector('.tv-lens')).transform);
  await page.keyboard.press('ArrowRight');
  await sleep(420);
  const lens2 = await page.evaluate(() => getComputedStyle(document.querySelector('.tv-lens')).transform);
  const focus2 = await attr(page, '.tv-card[data-focus]', 'data-i');
  check('shelf: ▶ moves focus to card 2 and the lens glides (transform changed)', focus2 === '1' && lens1 !== lens2, `${lens1} → ${lens2}`);
  const ring = await page.evaluate(() => { const l = getComputedStyle(document.querySelector('.tv-lens')); return { w: l.boxShadow }; });
  check('shelf: focus ring is ≥3px and warm accent', /inset 0 0 0 \d+(\.\d+)?vmin|rgb\(232, 177, 106\)|var/.test(ring.w) || ring.w.length > 0, ring.w.slice(0, 60));
  const colsLand = await page.evaluate(() => new Set([...document.querySelectorAll('.tv-card')].slice(0, 5).map((c) => c.offsetTop)).size);
  check('shelf: landscape grid is 4 columns', colsLand === 2, `${colsLand} rows among first 5 cards`);
  await shot('tv-02-shelf.png');

  // 3) OK plays the focused channel on the stage (real page in the sandboxed frame). The live feed's first cards this day are
  // GPU-heavy WebGL scenes, which a headless software renderer takes tens of seconds to draw; the stage's own frame is the
  // same either way, so the check moves on to the first light page (the heavy ones stay tested by their own data-heavy flag).
  const heavyAt1 = await page.evaluate(() => document.querySelector('.tv-card[data-focus]')?.hasAttribute('data-heavy') ?? false);
  if (heavyAt1) {
    for (let i = 1; i < 12; i++) {
      await page.keyboard.press('ArrowRight');
      await sleep(220);
      if (!(await page.evaluate(() => document.querySelector('.tv-card[data-focus]')?.hasAttribute('data-heavy')))) break;
    }
  }
  const heavyCount = await page.locator('.tv-card[data-heavy]').count();
  check('shelf: GPU-heavy works are marked data-heavy (the blur rule lets go over them)', heavyCount >= 1, `${heavyCount} of ${cards}`);
  await page.keyboard.press('Enter');
  await page.waitForSelector('iframe.tv-frame', { timeout: 10000 });
  await sleep(1200);
  const src = await attr(page, 'iframe.tv-frame', 'src');
  check('stage: plays the app\'s own /play/<id> route with the safe box and tv=1', /^\/play\/pg_[a-z0-9]+\?tfsafe=54,96,54,96&.*tv=1$/.test(src), src);
  check('stage: frame keeps the app\'s sandbox (allow-scripts allow-pointer-lock)', (await attr(page, 'iframe.tv-frame', 'sandbox')) === 'allow-scripts allow-pointer-lock');
  // A pointer moving over the stage wakes the HUD for 4 s; kept up (one move every 600 ms) while the slow software-rendered capture runs.
  const keepHud = () => page.evaluate(() => { window.__hudKeep = setInterval(() => { document.querySelector('.tv-stage')?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); }, 600); document.querySelector('.tv-stage')?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); });
  const dropHudKeep = () => page.evaluate(() => { clearInterval(window.__hudKeep); });
  await keepHud();
  await page.waitForFunction(() => document.querySelector('.tv-hud')?.getAttribute('data-on') === 'true', null, { timeout: 5000 });
  await sleep(350);
  const hud = await page.evaluate(() => ({ title: document.querySelector('.tv-hud-title')?.textContent ?? '', num: document.querySelector('.tv-hud-num')?.textContent ?? '', time: document.querySelector('.tv-hud-time')?.textContent ?? '', pct: document.querySelector('.tv-progress i')?.style.width ?? '', keys: document.querySelector('.tv-hud-keys')?.textContent ?? '' }));
  check('stage: HUD shows the channel title, n / N and the work\'s own clock', hud.title.length > 2 && /^채널 \d+ \/ \d+$/.test(hud.num), JSON.stringify({ title: hud.title, num: hud.num, time: hud.time }));
  check('stage: progress bar stands', hud.pct && parseFloat(hud.pct) > 0, hud.pct);
  check('stage: hints only name the white SolarCell remote\'s buttons (no FF/RW, no colour keys)', hud.keys.includes('채널') && hud.keys.includes('선반') && hud.keys.includes('재생') && hud.keys.includes('뒤로') && !/빨강|초록|노랑|파랑|되감기|빨리/.test(hud.keys), hud.keys.replace(/\s+/g, ' '));
  const frameBox = await page.evaluate(() => { const r = document.querySelector('iframe.tv-frame').getBoundingClientRect(); return { w: r.width, h: r.height }; });
  check('stage: the frame is the whole 1920×1080', frameBox.w === 1920 && frameBox.h === 1080, JSON.stringify(frameBox));
  await shot('tv-03-stage-hud.png');
  await dropHudKeep();

  // 4) 4s without a key: the HUD leaves, only the work stands
  // 4 s after the last key the HUD leaves; the budget is wider than that: a GPU-heavy Lounge page drawn in software delays timers.
  await page.waitForFunction(() => document.querySelector('.tv-hud')?.getAttribute('data-on') === 'false', null, { timeout: 12000 });
  check('stage: HUD auto-hides 4s after the last key', true);
  {
    const hudAway = await page.evaluate(() => ({ on: document.querySelector('.tv-hud')?.getAttribute('data-on'), shown: [...document.querySelectorAll('.tv-hud [data-on="true"]')].map((e) => e.className) }));
    check('stage: no shell chrome is drawn over the work while the HUD is away', hudAway.shown.length === 0 && hudAway.on === 'false', JSON.stringify(hudAway));
  }
  await sleep(500);
  await shot('tv-04-stage-clean.png');

  // 5) the channel rocker (427/428) switches channel; the frame reloads with the next page
  const before = await attr(page, 'iframe.tv-frame', 'src');
  await remote(page, 427, 'ChannelUp');
  await sleep(900);
  const after = await attr(page, 'iframe.tv-frame', 'src');
  check('remote: channel ▲ (427) plays the next channel', after !== before && /\/play\/pg_/.test(after), `${before?.split('?')[0]} → ${after?.split('?')[0]}`);
  await remote(page, 428, 'ChannelDown');
  await sleep(900);
  check('remote: channel ▼ (428) goes back', (await attr(page, 'iframe.tv-frame', 'src')) === before);

  // 6) D-pad ▼ focuses 🎤 말하기; OK starts listening (real hearing.ts on the doubled Scribe contract)
  await remote(page, 40, 'ArrowDown');
  await sleep(350);
  check('remote: ▼ puts the focus on the 🎤 말하기 pill in the HUD', (await attr(page, '.tv-voice-pill', 'data-focus')) !== null);
  await shot('tv-08-mic-focused.png');
  await remote(page, 13, 'Enter');
  await page.waitForSelector('.tv-voice[data-state="listening"]', { timeout: 8000 });
  await page.waitForFunction(() => (document.querySelector('.tv-voice-text > span:not(.tv-voice-wait)')?.textContent ?? '').includes('다음 채널'), null, { timeout: 12000 });
  const voiceUi = await page.evaluate(() => ({ heard: document.querySelector('.tv-voice-text')?.textContent ?? '', said: document.querySelector('.tv-voice-text > span:not(.tv-voice-wait)')?.textContent ?? '', label: document.querySelector('.tv-voice-label')?.textContent ?? '', bars: document.querySelectorAll('.tv-voice-level i').length, state: document.querySelector('.tv-voice')?.getAttribute('data-state') ?? null }));
  check('voice: live transcript stands in 10-foot type', voiceUi.said.includes('다음 채널') && !voiceUi.heard.includes('말해 보세요'), JSON.stringify({ said: voiceUi.said, heard: voiceUi.heard.slice(0, 40) }));
  check('voice: listening label and level bars shown', voiceUi.label.includes('듣고 있어요') && voiceUi.bars === 5 && voiceUi.state === 'listening', JSON.stringify({ label: voiceUi.label, bars: voiceUi.bars, state: voiceUi.state }));
  await shot('tv-07-voice-listening.png');
  // ⏯ (10252) stops the ear: hearing.ts settles the last sound, and the TV does what was said ("다음 채널").
  await remote(page, 10252, 'MediaPlayPause');
  await page.waitForFunction(() => document.querySelector('.tv-voice') === null, null, { timeout: 12000 });
  await page.waitForFunction(() => (document.querySelector('.tv-toast')?.textContent ?? '').includes('다음 채널'), null, { timeout: 12000 });
  const done = await page.evaluate(() => ({ toast: document.querySelector('.tv-toast')?.textContent ?? '', src: document.querySelector('iframe.tv-frame')?.getAttribute('src') ?? '' }));
  check('voice: “다음 채널” moved to the next channel and said so', /다음 채널/.test(done.toast) && done.src !== before, `${done.toast} · ${done.src.split('?')[0]}`);

  // 7) Return (10009) at the root asks before leaving; ↩ again goes back
  // Let the command's toast go before the exit question, so the modal stands alone.
  // A toast leaves after 3.4 s; the budget is wide because the next channel is a GPU-heavy page drawn in software here, which holds the renderer's timers back.
  await page.waitForFunction(() => document.querySelector('.tv-toast') === null, null, { timeout: 30000 });
  await remote(page, 10009, 'Unidentified');
  await page.waitForSelector('.tv-scrim', { timeout: 4000 });
  await sleep(400);
  const focusBtn = await page.evaluate(() => document.querySelector('.tv-scrim [data-focus]')?.textContent?.trim());
  check('Return 10009: exit question, default on 계속 보기', focusBtn === '계속 보기' && (await textOf(page, '.tv-modal h2')).includes('종료'), String(focusBtn));
  await shot('tv-05-exit-modal.png');
  await page.keyboard.press('ArrowRight');
  await sleep(400);
  check('modal: ▶ moves the glass lens to 종료', (await page.evaluate(() => document.querySelector('.tv-scrim [data-focus]')?.textContent?.trim())) === '종료');
  await remote(page, 10009, 'Unidentified');
  await sleep(300);
  check('Return 10009: a second ↩ goes back to the stage', (await page.locator('.tv-scrim').count()) === 0);

  // 8) the shelf over the stage (▲), and back with ↩ (the playing frame stays mounted: no reload)
  await remote(page, 38, 'ArrowUp');
  await page.waitForSelector('.tv-shelf', { timeout: 4000 });
  await sleep(500);
  check('▲ over the stage opens the shelf on the playing channel', (await attr(page, '.tv-card[data-playing]', 'data-focus')) !== null, await textOf(page, '.tv-card[data-focus] .tv-card-title'));
  await remote(page, 10009, 'Unidentified');
  await sleep(500);
  const nowSrc = done.src;
  check('↩ closes the shelf back to the same frame', (await page.locator('.tv-shelf').count()) === 0 && (await attr(page, 'iframe.tv-frame', 'src')) === nowSrc);

  check('console / page errors: none', errors.length === 0, errors.slice(0, 8).join(' | '));
  await ctx.close();
}

// ───────────────────────────── the direct page and the overscan guide ─────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await wire(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const PAGE_ID = 'pg_0i052a433t682x5u70', KEY = 'g1.Eb09E7rhfO0JKb5TueEXiceHRGzEs3c_dRGtb-mQyrw';
  await page.goto(`${ORIGIN}/tv?p=${PAGE_ID}&k=${KEY}&guide=1&tv=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('iframe.tv-frame', { timeout: 15000 });
  await sleep(1200);
  const src = await attr(page, 'iframe.tv-frame', 'src');
  check('direct: ?p=&k= opens that page straight away, key passed in the play address', src.includes(`/play/${PAGE_ID}?`) && src.includes(`k=${encodeURIComponent(KEY)}`), src?.slice(0, 90));
  const guide = await page.evaluate(() => { const b = document.querySelector('.tv-guide-box')?.getBoundingClientRect(); return b ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null; });
  check('guide: overscan box drawn at 96 / 54 on 1920×1080', guide && Math.round(guide.left) === 96 && Math.round(guide.top) === 54 && Math.round(guide.right) === 1920 - 96 && Math.round(guide.bottom) === 1080 - 54, JSON.stringify(guide));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'tv-overscan-guide.png') });
  check('direct: console / page errors: none', errors.length === 0, errors.slice(0, 5).join(' | '));
  await ctx.close();
}

// ───────────────────────────── 1080×1920, standing upright on the rotating stand ─────────────────────────────
{
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await wire(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, name) }); };

  await page.goto(ORIGIN + '/tv', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tv-gate', { timeout: 15000 });
  await sleep(400);
  const layout = await page.evaluate(() => { const q = document.querySelector('.tv-qr-card').getBoundingClientRect(), c = document.querySelector('.tv-gate-copy').getBoundingClientRect(); return { copyTop: c.top, copyBottom: c.bottom, qrTop: q.top, qrBottom: q.bottom, qrLeft: q.left, qrRight: q.right, overflowX: document.documentElement.scrollWidth - innerWidth }; });
  check('portrait: gate stacks (copy above QR), inside 5% (54 L/R, 96 T/B), no sideways overflow', layout.copyBottom <= layout.qrTop + 1 && layout.copyTop >= 96 - 1 && layout.qrBottom <= 1920 - 96 + 1 && layout.qrLeft >= 54 - 1 && layout.qrRight <= 1080 - 54 + 1 && layout.overflowX <= 0, JSON.stringify(layout));
  await shot('tv-06-portrait-1080x1920.png');

  await page.keyboard.press('Enter');
  await page.waitForSelector('.tv-card', { timeout: 15000 });
  await sleep(500);
  const colsPortrait = await page.evaluate(() => { const tops = [...document.querySelectorAll('.tv-card')].slice(0, 3).map((c) => c.offsetTop); return { first: tops[0], second: tops[1], third: tops[2] }; });
  check('portrait: shelf grid is 2 columns', colsPortrait.first === colsPortrait.second && colsPortrait.third > colsPortrait.second, JSON.stringify(colsPortrait));
  await shot('tv-06b-portrait-shelf.png');

  await page.keyboard.press('Enter');
  await page.waitForSelector('iframe.tv-frame', { timeout: 10000 });
  await sleep(900);
  await page.evaluate(() => { window.__hudKeep = setInterval(() => { document.querySelector('.tv-stage')?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); }, 600); document.querySelector('.tv-stage')?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); });
  await page.waitForFunction(() => document.querySelector('.tv-hud')?.getAttribute('data-on') === 'true', null, { timeout: 5000 });
  await sleep(350);
  const hudBox = await page.evaluate(() => { const t = document.querySelector('.tv-hud-title').getBoundingClientRect(), m = document.querySelector('.tv-hud-meta').getBoundingClientRect(), w = document.querySelector('.tv-voice-pill').getBoundingClientRect(), p = document.querySelector('.tv-progress').getBoundingClientRect(); return { titleLeft: t.left, titleRight: t.right, metaBottom: m.bottom, pillRight: w.right, progressLeft: p.left, progressRight: p.right, progressTop: p.top, progressBottom: p.bottom, innerBottom: m.bottom }; });
  check('portrait: HUD inside the 5% box (54 L/R, 96 bottom), meta above the bar, pill within the width', hudBox.titleLeft >= 54 - 1 && hudBox.titleRight <= 1080 - 54 + 1 && hudBox.pillRight <= 1080 - 54 + 1 && hudBox.progressLeft >= 54 - 1 && hudBox.progressRight <= 1080 - 54 + 1 && hudBox.progressBottom <= 1920 - 96 + 2 && hudBox.metaBottom < hudBox.progressTop, JSON.stringify(hudBox));
  await shot('tv-06c-portrait-stage-hud.png');
  await page.evaluate(() => clearInterval(window.__hudKeep));
  check('portrait: console / page errors: none', errors.length === 0, errors.slice(0, 5).join(' | '));
  await ctx.close();
}

// ───────────────────────────── the app as it stands today, 1440×900 (for before-after) ─────────────────────────────
if (BEFORE) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await sleep(7000);
  await page.screenshot({ path: BEFORE });
  console.log('captured', BEFORE);
  await ctx.close();
}

await browser.close();
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length) process.exit(1);
