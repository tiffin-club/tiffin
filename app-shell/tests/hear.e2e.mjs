// Hold-to-speak in a real browser: a fake microphone, a stand-in Scribe socket, a real touch held on the button.
//   npm run e2e:hear     (SHOTS=<dir> keeps the frames)
// Holds what the unit tests cannot: the press registers (the button goes on), the wave moves (--lvl), the words appear
// live under the finger, and they stay in the line after the lift.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8797, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
const SHOTS = process.env.SHOTS;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`, '--var', 'ELEVENLABS_API_KEY:stand-in', '--var', 'HEAR_DAY_SECONDS:6000'], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fails = [];
// The app's marks step back after 2.5 s (App.tsx CALM_AFTER): a touch on the app brings them back before a hidden button is pressed.
const wake = async (app) => { await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await app.waitForTimeout(220); };
const fail = (m) => { fails.push(m); console.log('FAIL ' + m); };

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  await up();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const seed = await browser.newContext();
  const sp = await seed.newPage();
  await sp.goto(BASE + '/');
  await sp.evaluate(async () => {
    const j = (p, b) => fetch(p, { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(b) });
    await j('/auth/test', {}); await j('/api/age', { year: 1990 }); await j('/api/join', {});
  });
  const state = await seed.storageState();
  await seed.close();

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, storageState: state, permissions: ['microphone'] });
  const app = await ctx.newPage();
  const log = [];
  app.on('console', (m) => { if (m.type() === 'error') log.push(m.text() + ' ' + (m.location().url ?? '')); });
  app.on('pageerror', (e) => log.push('pageerror ' + e.message));
  // The token and the socket are stand-ins: the cloud's proxy cannot open Scribe's socket, so the app's own side is what is held.
  await app.route('**/api/hear', (r) => r.request().method() === 'POST' ? r.fulfill({ json: { id: 'h1', seconds: 60, rate: 16000, url: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime?token=stand-in' } }) : r.continue());
  await app.route('**/api/hear/done', (r) => r.fulfill({ json: { ok: true } }));
  let chunks = 0;
  await app.routeWebSocket(/elevenlabs/, (ws) => {
    ws.send(JSON.stringify({ message_type: 'session_started' }));
    ws.onMessage((m) => {
      const d = JSON.parse(String(m));
      if (d.message_type === 'input_audio_chunk' && ++chunks === 3) ws.send(JSON.stringify({ message_type: 'partial_transcript', text: 'hello there' }));
      if (d.commit) ws.send(JSON.stringify({ message_type: 'committed_transcript', text: 'hello there friend' }));
    });
  });
  await app.goto(BASE + '/');
  await app.waitForTimeout(2500);
  await wake(app);
  await app.locator('button[aria-label="Talk to your tiffin agent"]').click();
  await app.waitForTimeout(1200);
  const mic = app.locator('button.hear');
  if (!(await mic.count())) { fail('no microphone button in the talk'); }
  else {
    const b = await mic.boundingBox();
    const cdp = await ctx.newCDPSession(app);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await touch('touchStart', x, y);
    await app.waitForTimeout(1200);
    if (SHOTS) await app.screenshot({ path: `${SHOTS}/hear-held.png` });
    if (!(await app.locator('button.hear[data-on]').count())) fail('the press did not turn the button on');
    // The fake microphone beeps now and then: the wave is the loudest it reached while held.
    const lvl = await app.locator('.compose').evaluate(async (e) => { let m = 0; for (let i = 0; i < 60; i++) { m = Math.max(m, Number(e.style.getPropertyValue('--lvl')) || 0); await new Promise((r) => setTimeout(r, 50)); } return m; });
    if (!lvl) fail('the wave did not move (--lvl = ' + JSON.stringify(lvl) + ')');
    const live = (await app.locator('.said').textContent().catch(() => '')) ?? '';
    if (!/hello there/.test(live)) fail('the words did not appear live under the finger: ' + JSON.stringify(live));
    await touch('touchEnd');
    await app.waitForTimeout(1800);
    if (SHOTS) await app.screenshot({ path: `${SHOTS}/hear-lifted.png` });
    const said = await app.locator('.typed input').inputValue();
    if (!/hello there/.test(said)) fail('the words did not stay in the line after the lift: ' + JSON.stringify(said));
  }
  if (log.length) console.log('console:', log.slice(0, 6).join(' | '));
} finally { try { process.kill(-dev.pid); } catch { /* gone */ } await browser.close(); }
if (fails.length) { console.log(`HEAR-E2E: FAIL (${fails.length})`); process.exit(1); }
console.log('HEAR-E2E: PASS');
