// A page's face, kept as the person chose it, and a page named by the address, in a real browser (QA 12-15, 8th round).
//   npm run e2e:face            (SHOTS=<dir> keeps a screen at each step)
// Builds the app, runs the worker (wrangler dev), signs in, publishes a page whose front fades out by script in its last
// 0.6 s (as the page made in the QA did) into one tiffin and two pages into another, then checks:
//   #526  Turn over from its back stands on a front that can be read, not on the faded last frame of its story (a black stage).
//   #499  that front is still the face shown after a reload, past the end of the story.
//   #633  an address naming a page of the tiffin not shown first opens that tiffin, even when the first feed answers late.
//   one   a page of one face (owner 12-15) plays, answers a tap on the same screen, and is offered no Turn over, before or
//         after its opening ends.
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 8798, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
const SHOTS = process.env.SHOTS;
/** Which checks run (CASES=526,499,633): by default the ones whose fix has landed. */
const CASES = (process.env.CASES ?? '526,499,633,one').split(',');
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
const fails = [];
// The app's marks step back after 2.5 s (App.tsx CALM_AFTER): a touch on the app brings them back before a hidden button is pressed.
const wake = async (app) => { await app.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await app.waitForTimeout(220); };
const fail = (m) => { fails.push(m); console.log('FAIL ' + m); };
const ok = (m) => console.log('ok   ' + m);
const fixture = (n) => readFileSync(new URL(`./fixtures/pages/${n}.html`, import.meta.url), 'utf8');
const ON = '.face[data-on] ';

const browser = await chromium.launch();
try {
  await up();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const seed = await browser.newContext();
  const sp = await seed.newPage();
  await sp.goto(BASE + '/');
  const made = await sp.evaluate(async (pages) => {
    const j = async (p, m = 'GET', b) => { const r = await fetch(p, { method: m, headers: { 'x-tiffin': '1' }, body: b ? JSON.stringify(b) : undefined }); return r.json().catch(() => null); };
    await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {});
    const out = [];
    for (const [title, html, subject] of pages) out.push(await j('/api/pages', 'POST', { title, html, subject }));
    return out;
  }, [['Line 2, where to change', fixture('fade'), 'Trains'], ['Low tide, first light', fixture('first'), 'Tides'], ['The pour', fixture('pour'), 'Tides'], ['One scene', fixture('scene'), 'Scenes']]);
  if (!made.every((m) => m?.id)) throw new Error('publish: ' + JSON.stringify(made));
  const state = await seed.storageState();
  await seed.close();
  const [fade] = made.map((m) => m.id);

  const open = async (late = null) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, storageState: state, colorScheme: 'dark' });
    await ctx.addInitScript(() => { localStorage.setItem('tiffin.opens', 'mine'); });
    // The first feed answers after the one asked once who is signed in is known (QA #633's order).
    // `late` is [which answer of Mine's feed (1st, 2nd) is held, for how long]: the app asks once on load and again once who is
    // signed in is known, and either can answer last.
    let n = 0;
    if (late) await ctx.route('**/api/feed?tab=mine', async (r) => { n++; if (n === late[0]) await new Promise((d) => setTimeout(d, late[1])); await r.continue(); });
    return { ctx, app: await ctx.newPage() };
  };
  const pressed = (app) => app.locator(ON + '.rail [aria-label="Turn over"]').getAttribute('aria-pressed').catch(() => null);
  /** What the page on stage shows: how lit its front is, and whether its back is up. */
  const shows = async (app) => {
    const f = app.frames().find((x) => x.url().includes(`/play/${fade}`));
    return f ? f.evaluate(() => ({ front: +getComputedStyle(document.getElementById('front')).opacity, back: document.body.classList.contains('turned') })) : null;
  };
  const shot = async (app, n) => { if (SHOTS) await app.screenshot({ path: `${SHOTS}/${n}.png` }); };

  if (CASES.includes('526') || CASES.includes('499')) {
  // #526: on its back by itself, Turn over brings a front that can be read, and it stays so.
  {
    const { ctx, app } = await open();
    await app.goto(`${BASE}/?p=${fade}`);
    await app.waitForTimeout(11_000);
    const was = await shows(app);
    if (!was?.back || (await pressed(app)) !== 'true') fail(`#526 the page did not end on its back by itself (${JSON.stringify(was)}, pressed ${await pressed(app)})`);
    await shot(app, '526-0-back');
    await wake(app);
    await app.locator(ON + '.rail [aria-label="Turn over"]').click();
    // Within 1.2 s of the turn coming round (210 + 270 ms), the front is whole and nothing stands over it.
    await app.waitForTimeout(480 + 1200);
    const soon = await shows(app), cover = await app.evaluate(() => { const w = document.querySelector('.face[data-on] .pages .wait'); return w ? getComputedStyle(w).visibility : 'none'; });
    await shot(app, '526-1-soon');
    if (!soon || soon.back || soon.front < .9 || cover === 'visible') fail(`#526 1.2 s after the turn the front is not whole (front ${soon?.front}, colour ${cover})`);
    else ok(`#526 front whole 1.2 s after the turn (opacity ${soon.front}, colour ${cover})`);
    await app.waitForTimeout(12_000 - 1680);
    const now = await shows(app), p = await pressed(app);
    const wait = await app.evaluate(() => { const w = document.querySelector('.face[data-on] .pages .wait'); return w ? getComputedStyle(w).visibility : 'none'; });
    await shot(app, '526-1-front');
    if (!now || now.back || now.front < .9) fail(`#526 12 s after Turn over the front is not readable (front opacity ${now?.front}, back ${now?.back})`);
    else ok(`#526 front stands readable 12 s after Turn over (opacity ${now.front})`);
    if (p !== 'false') fail(`#526 Turn over says pressed=${p} on the front`); else ok('#526 aria-pressed=false on the front');
    if (wait === 'visible') fail('#526 the stage colour stands over the page'); else ok(`#526 no colour over the page (${wait})`);

    // #499: the front the person chose is the face after a reload, past the end of its story.
    if (CASES.includes('499')) {
    await app.reload();
    await app.waitForTimeout(15_000);
    const after = await shows(app), q = await pressed(app);
    await shot(app, '499-reload');
    if (!after || after.back || after.front < .9) fail(`#499 15 s after a reload the chosen front is gone (front ${after?.front}, back ${after?.back})`);
    else ok(`#499 the chosen front holds 15 s after a reload (opacity ${after.front})`);
    if (q !== 'false') fail(`#499 after a reload Turn over says pressed=${q}`); else ok('#499 aria-pressed=false after a reload');
    }
    await ctx.close();
  }
  }

  // #633: a page of the tiffin not shown first, named by the address, opens in its tiffin, the first feed answering late.
  if (CASES.includes('633')) for (const late of [null, [1, 1500], [2, 1500], [3, 1500], [4, 1500]]) {
    const { ctx, app } = await open(late);
    await app.goto(BASE + '/');
    await app.waitForTimeout(3000);
    const title = () => app.evaluate(() => document.querySelector('.face[data-on] .pages iframe[aria-hidden="false"]')?.title ?? document.querySelector('.face[data-on] .pages iframe')?.title ?? '');
    const firstOn = await title();
    // A page of the other tiffin: Trains holds the fading page alone, Tides the other two (its second, not its first).
    const T = ['Line 2, where to change', 'Low tide, first light', 'The pour'];
    const k = firstOn === T[0] ? 2 : 0, target = made[k], want = T[k];
    await app.goto(`${BASE}/?p=${target.id}`);
    await app.waitForTimeout(6000);
    const got = await title(), url = new URL(app.url()).searchParams.get('p');
    await shot(app, `633-late${late}`);
    if (got !== want || url !== target.id) fail(`#633 (feed held ${JSON.stringify(late)}) opened "${got}" (?p=${url}), not "${want}" (?p=${target.id}) from "${firstOn}"`);
    else ok(`#633 (feed held ${JSON.stringify(late)}) "${want}" opens in its own tiffin from "${firstOn}"`);
    await ctx.close();
  }
  // one: a page of one face is a whole page in the app. It plays, a tap on it is its own, and nothing offers to turn it.
  if (CASES.includes('one')) {
    const { ctx, app } = await open();
    const scene = made[3].id, began = Date.now();
    await app.goto(`${BASE}/?p=${scene}`);
    const frame = async () => { for (let i = 0; i < 100; i++) { const f = app.frames().find((x) => x.url().includes(`/play/${scene}`)); if (f) return f; await app.waitForTimeout(50); } return null; };
    const f = await frame();
    if (!f) fail('one: the page of one face did not open');
    else {
      await f.waitForFunction(() => +document.getElementById('head').style.opacity > .99, null, { timeout: 10_000 }).catch(() => undefined);
      const lit = Date.now() - began;
      await shot(app, 'one-0-open');
      const turns = () => app.locator(ON + '.rail [aria-label="Turn over"]').count();
      if (await turns()) fail('one: Turn over is offered on a page of one face'); else ok(`one: plays (headline whole ${lit} ms after the address, wrangler dev), no Turn over`);
      // Out of focus a tap on the scene leads into focus and reaches nothing of it (spec §1, owner 12-19); in focus its taps are its own.
      await f.locator('#dial').click();
      await app.waitForTimeout(600);
      const led = await app.evaluate(() => document.querySelector('.app').hasAttribute('data-focus'));
      await f.locator('#dial').click();
      await f.locator('#dial').click();
      const said = await f.locator('#dial').textContent();
      if (!led || said !== '2') fail(`one: a tap led in ${led}, two taps in focus read "${said}", not 2`); else ok('one: a tap leads in, and two taps in focus are the scene\'s own (dial at 2)');
      await app.keyboard.press('Escape'); await app.getByRole('button', { name: 'Leave' }).click();
      await app.waitForTimeout(8000);
      await shot(app, 'one-1-after');
      const still = await f.evaluate(() => ({ head: +document.getElementById('head').style.opacity, turned: document.body.classList.contains('turned') })).catch(() => null);
      const url = new URL(app.url()).searchParams.get('p');
      if (await turns()) fail('one: Turn over came after the opening ended');
      else if (!still || still.head < .99 || still.turned || url !== scene) fail(`one: after its opening the scene is not on stage (${JSON.stringify(still)}, ?p=${url})`);
      else ok('one: 8 s past its opening the scene stays on stage, whole, with no Turn over');
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* gone */ }
}
console.log(fails.length ? `FACE: FAIL (${fails.length})` : 'FACE: PASS');
process.exit(fails.length ? 1 : 0);
