// The rail over the Lounge's reel coming and going, measured frame by frame in a real browser on the real worker (owner 2026-12-23: it "loaded
// slowly and went fast"). A tap near the rail and one far from it bring it whole in the same short time; the same tap again
// lets it go over about as long, with its caption and shade, and no ripple is left running after it.
//   vite build && node tests/rail-tempo.e2e.mjs        (SHOTS=<dir> keeps the frames; ASIS=1 only measures and says what happens)
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8799, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-tempo-');
const SHOTS = process.env.SHOTS, ASIS = Boolean(process.env.ASIS);
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', STATE, '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: 'ignore', detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const { bridgeModule } = await import('../scripts/build-bridge.mjs');
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)[1]);
const TITLE = 'Morning at the wheel';
const PAGE = `<!doctype html><html><head><script>${BRIDGE}</script><meta name="viewport" content="width=device-width"><style>body{margin:0;height:100vh;background:linear-gradient(#5d7a72,#a9b9a8 45%,#3b2f28);color:#fff;font:600 24px system-ui}i{position:absolute;left:50%;top:22%;width:220px;height:50%;translate:-50% 0;border-radius:46% 46% 40% 40%;background:#8d7f72}p{position:absolute;left:24px;bottom:40px;margin:0}</style></head><body><i></i><p>${TITLE}<br>Drag the clay</p></body></html>`;
const CSP = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors " + BASE;

/** Watches every frame from the finger's lift: how much of each part is seen. */
const watch = () => {
  window.__seen = [];
  addEventListener('pointerup', (e) => {
    const t0 = performance.now(), run = [], slot = e.target.closest('.slot'); // none for the press on the work set back (BackTo.tsx)
    window.__seen.push(run);
    const see = (el) => (el ? Number(getComputedStyle(el).opacity) : 0);
    const look = () => {
      const rail = document.querySelector('.rail'), pill = see(rail);
      run.push({ t: Math.round(performance.now() - t0), pill, icons: rail ? [...rail.querySelectorAll('button')].map((b) => pill * see(b)) : [], water: Boolean((slot ?? document).querySelector('.membrane')) });
    };
    look();
    const frame = () => {
      look();
      if (performance.now() - t0 < 1900) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, true);
};
/** What a person sees of one coming or going, in ms from the finger's lift. */
const came = (run) => ({
  pill: run.find((f) => f.pill > 0.5)?.t, first: run.find((f) => f.icons.some((o) => o > 0.5))?.t, last: run.find((f) => f.icons.length && f.icons.every((o) => o > 0.5))?.t,
  whole: run.find((f) => f.icons.length && f.icons.every((o) => o > 0.98))?.t,
});
const went = (run) => {
  const seen = (f) => Math.max(0, ...f.icons), gone = run.find((f) => seen(f) < 0.02);
  return { gone: gone?.t, between: run.filter((f) => seen(f) >= 0.02 && seen(f) < 0.98).length, water: run.filter((f) => f.water).at(-1)?.t ?? 0 };
};

const fixtures = async (ctx) => {
  await ctx.route(BASE + '/api/feed*', (r) => r.fulfill({ json: { pages: [{ id: 'pg_wheel', title: TITLE, subtitle: 'Shape a pot with one hand', tiffin: 'Clay', color: '#3b2f28', likes: 0 }] } }));
  await ctx.route(new RegExp('^' + BASE + '/play/pg_wheel(\\?.*)?$'), (r) => r.fulfill({ body: PAGE, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP } }));
};

/** Into the reel, by a tap on the first card; what was seen of that tap is dropped. */
const reel = async (p) => { await p.locator('.lead-play').tap(); await p.locator('.reel .leaf[data-rel="0"] .card').waitFor({ timeout: 15000 }); await p.waitForTimeout(2000); await p.evaluate(() => { window.__seen.splice(0); }); };
/** The rail, by the work's name. Under the row (rowed.ts) the name comes as a tap on the work calls it; what was seen of that tap is dropped. */
const call = async (p, x, y) => {
  const name = p.locator('.reel-name'); if (!await name.count()) { await p.touchscreen.tap(x, y); await name.waitFor({ timeout: 5000 }); await p.evaluate(() => { window.__seen.pop(); }); }
  await name.tap({ force: true, timeout: 5000 });
};
const bad = [];
const check = (ok, m) => { console.log((ok ? 'ok   ' : ASIS ? 'as-is ' : 'FAIL ') + m); if (!ok) bad.push(m); };
const browser = await chromium.launch();
try {
  await up();
  for (const [name, w, h] of [['wide', 1376, 860], ['phone', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, colorScheme: 'dark', ...(SHOTS ? { recordVideo: { dir: `${SHOTS}/${name}`, size: { width: w, height: h } } } : {}) });
    await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
    await fixtures(ctx);
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
    await p.addInitScript(watch); await p.goto(BASE + '/');
    await p.locator('.work[data-plays] .card-live[data-drawn]').first().waitFor({ timeout: 15000 });
    await reel(p);
    const tap = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(90); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    const bring = () => call(p, w * .3, h * .7);
    for (const [where, x, y] of [['near the rail', w * 0.7, h * 0.47], ['far from it', w * 0.12, h * 0.25]]) {
      await p.waitForTimeout(700);
      // The rail is asked for by the work's name (a short tap on the page is the controls' size); a tap on the page puts it away.
      await bring(); await p.waitForTimeout(2100); await tap(x, y); await p.waitForTimeout(2100);
      const [a, b] = await p.evaluate(() => window.__seen.splice(0)), i = came(a), o = went(b), at = `${name}, a tap ${where}: `;
      if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); writeFileSync(`${SHOTS}/${name}-${where.split(' ')[0]}.json`, JSON.stringify({ in: a, out: b })); }
      console.log(at + JSON.stringify({ in: i, out: o }));
      check(i.first - i.pill <= 100, at + `the first icon comes with its glass (${i.first - i.pill} ms after)`);
      check(i.whole - i.pill <= 340, at + `the rail is whole within 340 ms of being seen (${i.whole - i.pill})`);
      check(o.between >= 4 && o.gone >= 140 && o.gone <= 320, at + `it goes over 140 to 320 ms, not in one frame (${o.gone} ms, ${o.between} frames between)`);
      check(o.water <= 60, at + `no ripple runs after the rail is put away (${o.water} ms)`);
    }
    // Put away while it still comes, and asked for again while it goes: it turns round where it is, with no jump and one rail.
    const x = w * 0.5, y = h * 0.4, tapQuick = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(30); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    // A cut is .9 or more in one frame; the transition is .32 at its steepest, and twice that where this machine drops a frame.
    const jump = (run) => Math.max(...run.slice(1).map((f, i) => Math.abs(f.pill - run[i].pill) / Math.max(1, (f.t - run[i].t) / 16.7)));
    await bring(); await p.waitForTimeout(90); await tapQuick(); await p.waitForTimeout(90); await bring(); await p.waitForTimeout(2100);
    const [, off, on] = await p.evaluate(() => window.__seen.splice(0));
    if (SHOTS) console.log('off ' + off.slice(0, 12).map((f) => f.t + ':' + f.pill.toFixed(2)).join(' ') + '\non  ' + on.slice(0, 12).map((f) => f.t + ':' + f.pill.toFixed(2)).join(' '));
    check(jump(off.filter((f) => f.t < 110)) < 0.7, `${name}: put away while it comes, it turns round where it is (${jump(off.filter((f) => f.t < 110)).toFixed(2)} a frame)`);
    check(jump(on) < 0.7, `${name}: asked for again while it goes, it turns round where it is (${jump(on).toFixed(2)} a frame)`);
    const back = await p.evaluate(() => ({ n: document.querySelectorAll('.rail').length, o: Number(getComputedStyle(document.querySelector('.rail') ?? document.body).opacity), held: document.querySelector('.rail')?.matches('[inert]') }));
    check(back.n === 1 && back.o === 1 && !back.held, `${name}: and it comes back whole and answers (${JSON.stringify(back)})`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    check(await p.locator('.rail').count() === 0, `${name}: Escape puts it away`);
    await ctx.close();
  }
  // Where less motion is asked it is there, and away, at once.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiffin.greeted', '1'); } catch { /* a sandboxed page has none */ } }); // not a first look: the Lounge, with no sign-in before it
  await fixtures(ctx);
  const p = await ctx.newPage(); await p.addInitScript(watch); await p.goto(BASE + '/'); await p.locator('.slot .card').first().waitFor(); await p.waitForTimeout(1500); await reel(p);
  await call(p, 195, 560); await p.waitForTimeout(2000); await p.touchscreen.tap(195, 340); await p.waitForTimeout(2000);
  const [a, b] = await p.evaluate(() => window.__seen.splice(0)), part = (run) => run.filter((f) => f.icons.some((o) => o > 0.02 && o < 0.98)).length;
  check(came(a).whole !== undefined && part(a) === 0 && part(b) === 0 && b.at(-1).icons.length === 0, `with less motion the rail is there and away at once (${part(a)}, ${part(b)} frames between)`);
} finally {
  await browser.close();
  process.kill(-dev.pid, 'SIGTERM');
}
if (bad.length && !ASIS) { console.error(`rail tempo e2e: ${bad.length} failed`); process.exit(1); }
console.log('rail tempo e2e done');
