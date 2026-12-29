// The curtain with the keyboard up, measured (owner 12-11: on iOS the page showed between the grip bar and the keyboard's bar, and the
// ↳ chips were cut or rolled under the line). A phone's keyboard shrinks what is visible; this shrinks it the same way, by what
// `window.visualViewport` reports, and reads where the curtain stands.
//   node tools/iphone/keyboard.mjs <url> [--engine chromium|webkit] [--out <dir>]
// The page is the real deployed bundle, signed in by a stand-in (`/api/me`, `/api/talk` answered here): a session cannot sign in on
// staging. The Lounge works behind the curtain are a still page (STILL): the curtain is what is measured. Say so in a report.
// Last line: KEYBOARD-CHECK: PASS|FAIL. Exit 0 pass, 1 a check failed, 2 usage.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Phones: the window, and the visible height while a keyboard (and its bar) is up. 390x844 to 390x500 is the iPhone 16 Pro's. */
export const CLASSES = [
  { name: 'iphone-16-pro', width: 390, height: 844, keys: 500 },
  { name: 'iphone-se', width: 375, height: 667, keys: 331 },
  { name: 'iphone-16-pro-max', width: 440, height: 956, keys: 612 },
  // The iPhone Duo's inner display stood upright (669x951, CLAUDE.md "Working style" 3). The cover's size is not here: PWA Stage's list is not available to this tool.
  { name: 'iphone-duo-inner-upright', width: 669, height: 951, keys: 580 },
];
/** How the keyboard takes the screen: Safari keeps its window and pans the visible area; a Home Screen app's window shrinks to the keys. */
/** Both looks: the taps are painted in the card's colour, which is not the same colour in each. Light is run in Safari only, on every class. */
export const LOOKS = ['dark', 'light'];
export const MODES = [
  { name: 'safari', pan: 0 },
  { name: 'safari-panned', pan: 64 },
  { name: 'home-screen', pan: 0, window: true },
];

const TALK = 'Low tide at six, and the harbour wall is bare. Here is what I read this morning across your three sources: the first is a long note about the tide tables; the second keeps the ferry times; the third is a letter that says nothing yet. I would start from the tide tables and keep the ferry times beside them, because that is what you open most. Shall I make that page now, or look at the letter first?';
const ME = { person: { name: 'Mina Kim', googleName: 'Mina Kim', email: 'mina@example.com', picture: '', topics: ['Sea'] }, joining: null, age: 'ok', google: false, test: true };

/**
 * What plays behind the curtain here. A Lounge work that draws 3D gives no frame for seconds where there is no GPU, and the press then never
 * finds its button still (run 51071464203). The real works are played by the iPhone classes and by signed-out.mjs.
 */
export const STILL = '<!doctype html><meta name="viewport" content="width=device-width"><title>still</title><body style="margin:0;height:100vh;background:#345">';
/** A played work's own document, not its files. */
export const isPage = (url) => /^\/play\/pg_[a-z0-9]+\/?$/.test(url.pathname);

/** What a curtain with the keys up must show; each string is one thing that is wrong. */
export function judge(c, k) {
  const wrong = [];
  const eq = (a, b) => Math.abs(a - b) <= 1;
  if (k.body.bottom < k.vv.bottom - 0.5) wrong.push(`the curtain ends ${(k.vv.bottom - k.body.bottom).toFixed(1)}px above the keys (page shows between)`);
  if (k.body.top > k.vv.top + 0.5) wrong.push(`the curtain starts ${(k.body.top - k.vv.top).toFixed(1)}px under the visible top`);
  for (const [x, on] of Object.entries(k.edge)) if (!on) wrong.push(`the pixel row on the keys' edge at x=${x} is not the curtain's body`);
  if (k.canopy > 0.5) wrong.push(`the canopy still hangs ${k.canopy.toFixed(1)}px under the body`);
  // The rise itself, frame by frame (recorded 12-12 on the installed app: the curtain flew down by the first pan, shrank short of the keys, the talk ran through its history).
  const up = k.rise.filter((f) => c.vh - f.vvH >= 120);
  const short = Math.max(0, ...up.map((f) => f.target - f.bottom));
  if (short > 1) wrong.push(`while the keys rose, the curtain stood ${short.toFixed(0)}px short of them (page between)`);
  const low = Math.max(0, ...up.filter((f) => f.win).map((f) => f.top));
  if (low > 1) wrong.push(`while the keys rose, the curtain was carried ${low.toFixed(0)}px down by a pan the window had already taken`);
  // The talk is carried with the curtain's height; a smooth scroll runs on after the height has stopped (it ran the whole history past the eye).
  const rest = k.rise.findLastIndex((f, i) => i && Math.abs(f.bottom - k.rise[i - 1].bottom) > 0.5) + 1;
  const after = k.rise.filter((f, i) => i > rest && f.scroll !== k.rise[i - 1].scroll).length;
  if (after > 2) wrong.push(`the talk went on scrolling for ${after} frames after the curtain had stopped (run through, not carried)`);
  if (k.posture === 'compact' && k.scene !== 'hidden') wrong.push(`the scene is ${k.scene} while the keys are up`);
  if (k.leak.length) wrong.push(`the page shows through at ${k.leak.join(', ')}`);
  if (!k.chips.length) wrong.push('the agent offered taps and none is in the talk');
  for (const [i, h] of k.chips.entries()) {
    if (h.top < k.talk.top - 0.5 || h.bottom > k.talk.bottom + 0.5) wrong.push(`tap ${i + 1} is cut by the talk (${h.top}..${h.bottom} in ${k.talk.top}..${k.talk.bottom})`);
    if (h.bottom > k.compose.top + 0.5) wrong.push(`tap ${i + 1} goes under the line (bottom ${h.bottom}, line top ${k.compose.top})`);
    if (!h.seen) wrong.push(`tap ${i + 1} is not what a touch at its middle reaches`);
  }
  if (!(k.talk.height < c.talk.height - 1)) wrong.push(`the talk did not give way (${c.talk.height} -> ${k.talk.height})`);
  if (!eq(k.compose.height, c.compose.height)) wrong.push(`the line changed height (${c.compose.height} -> ${k.compose.height})`);
  for (const [i, h] of k.chips.entries()) if (c.chips[i] && !eq(h.height, c.chips[i].height)) wrong.push(`tap ${i + 1} changed height (${c.chips[i].height} -> ${h.height})`);
  if (k.compose.bottom > k.vv.bottom + 0.5 || k.grip.bottom > k.vv.bottom + 0.5) wrong.push('the line or the grip is below the keys');
  if (k.sideways > 1) wrong.push(`the page scrolls sideways by ${k.sideways}px`);
  for (const where of ['top', 'end']) {
    const e = k.scrolled[where];
    for (const [i, h] of e.entries()) if (h.top < k.talk.top - 0.5 || h.bottom > k.talk.bottom + 0.5 || !h.seen) wrong.push(`scrolled to the talk's ${where}, tap ${i + 1} is cut or covered`);
  }
  if (k.after.data) wrong.push('the curtain still holds the keyboard after it went');
  if (!eq(k.after.body, c.body.height)) wrong.push(`the curtain did not return to its height (${c.body.height} -> ${k.after.body})`);
  if (!(k.after.canopy > 4)) wrong.push('the canopy did not come back after the keys went');
  return wrong;
}

/** Reads the curtain: its parts' boxes, the visible area, what a touch reaches along the keys' edge and at each tap. */
const read = () => {
  const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: +b.top.toFixed(1), bottom: +b.bottom.toFixed(1), height: +b.height.toFixed(1) }; };
  const q = (s) => document.querySelector(s);
  const vv = window.visualViewport, top = vv.offsetTop, bottom = top + vv.height;
  const reaches = (e, x, y) => { const at = document.elementFromPoint(x, y); return Boolean(at && e.contains(at)); };
  const chips = [...document.querySelectorAll('.curtain .choices .btn')].map((e) => { const b = box(e), r = e.getBoundingClientRect(); return { ...b, seen: reaches(e, r.left + r.width / 2, r.top + r.height / 2) }; });
  const body = q('.curtain-body');
  const edge = {};
  for (const x of [1, Math.round(innerWidth / 2), innerWidth - 2]) { const at = document.elementFromPoint(x, Math.min(innerHeight - 1, Math.ceil(bottom) - 1)); edge[x] = Boolean(at && body.contains(at) && !at.closest('.canopy')); }
  // Nothing but the curtain is reached anywhere between the visible top and the keys: no page, no dim, no scene.
  const leak = [];
  for (let y = Math.ceil(top) + 1; y < bottom; y += 37) for (const x of [3, Math.round(innerWidth / 2), innerWidth - 3]) {
    const at = document.elementFromPoint(x, y);
    if (!at || !at.closest('.curtain')) leak.push(`${x},${Math.round(y)}`);
  }
  const c = q('.canopy').getBoundingClientRect();
  return { vv: { top, bottom }, body: box(body), canopy: c.height, talk: box(q('.talk')), compose: box(q('.compose-wrap')), grip: box(q('.grip')), chips, edge, leak: leak.slice(0, 4), sideways: document.documentElement.scrollWidth - innerWidth, posture: document.documentElement.dataset.posture, scene: getComputedStyle(q('.scene')).visibility, data: q('.curtain').hasAttribute('data-meet') };
};

function engineOf(name) {
  const here = createRequire(import.meta.url), there = createRequire(join(process.cwd(), 'noop.js'));
  for (const [r, pkg] of [[there, 'playwright'], [there, 'playwright-core'], [here, 'playwright'], [here, 'playwright-core']]) {
    try { const lib = r(pkg); if (lib[name]) return lib[name]; } catch { /* next */ }
  }
  throw new Error('playwright is not installed here (npm i playwright-core, or run it from a folder that has it)');
}

/** Runs every class in every mode against `base`; returns the lines to print, and whether all passed. */
/** Wakes the app's marks and has the curtain down, by New in the drawer; tried again where the marks stepped back under the press. */
export async function pressTalk(page, tries = 4) {
  for (let i = 1; ; i++) {
    await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await page.waitForTimeout(220);
    try { if (!await page.$('.drawer[data-on]')) await page.click('.menu', { timeout: 5000 }); await page.waitForTimeout(500); await page.click('.drawer-new', { timeout: 5000 }); return i; } catch (e) { if (i >= tries) throw e; }
  }
}

export async function run({ base, engine = 'chromium', out }) {
  // Through the agent's proxy (a cloud session) the browser goes out by it and trusts its certificate; a local page needs neither.
  const via = !/^https?:\/\/(localhost|127\.)/.test(base) ? process.env.HTTPS_PROXY || process.env.https_proxy : undefined;
  const browser = await engineOf(engine).launch(via ? { proxy: { server: via } } : {});
  const lines = [];
  let ok = true;
  try {
    const scenarios = [...CLASSES.flatMap((c) => MODES.map((m) => ({ c, m, look: 'dark' }))), ...CLASSES.map((c) => ({ c, m: MODES[0], look: 'light' }))];
    for (const { c, m, look } of scenarios) {
      const ctx = await browser.newContext({ viewport: { width: c.width, height: c.height }, deviceScaleFactor: 2, hasTouch: true, colorScheme: look, ...(via ? { ignoreHTTPSErrors: true } : {}), ...(engine === 'chromium' ? { isMobile: true } : {}) });
      await ctx.addInitScript(() => {
        // The visible area as a phone reports it: a stand-in `visualViewport` the check moves. In Safari the window stays as it is; as a Home
        // Screen app (`__sync`) the visible area follows the window, which shrinks to the keys.
        const t = new EventTarget(), vv = { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1,
          addEventListener: (...a) => t.addEventListener(...a), removeEventListener: (...a) => t.removeEventListener(...a) };
        const fire = () => { t.dispatchEvent(new Event('resize')); t.dispatchEvent(new Event('scroll')); };
        window.__keys = (h, top) => { vv.height = h; vv.offsetTop = top; fire(); };
        window.__sync = false;
        addEventListener('resize', () => { if (window.__sync) { vv.height = innerHeight; vv.offsetTop = 0; fire(); } });
        Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
        // Every frame: where the curtain's body is, against where the visible area ends.
        window.__rec = [];
        window.__watch = (ms) => { const t0 = performance.now(), tick = () => {
          const b = document.querySelector('.curtain-body')?.getBoundingClientRect(), tk = document.querySelector('.talk');
          if (b) { const win = Math.abs(innerHeight - vv.height) <= 2; window.__rec.push({ bottom: b.bottom, top: b.top, vvH: vv.height, target: win ? vv.height : vv.offsetTop + vv.height, win, scroll: Math.round(tk.scrollTop) }); }
          if (performance.now() - t0 < ms) requestAnimationFrame(tick); }; tick(); };
      });
      // The app starts dark whatever the phone says; only the person's own choice, kept in storage, makes it light (web/src/look.ts).
      if (look === 'light') await ctx.addInitScript(() => localStorage.setItem('tiffin.look', 'light'));
      await ctx.route('**/api/me', (r) => r.fulfill({ json: ME }));
      await ctx.route('**/api/talk', (r) => r.fulfill({ json: { text: TALK, rail: 'house', offers: ['Make that page', 'Look at the letter', 'Not now'] } }));
      await ctx.route(isPage, (r) => r.fulfill({ contentType: 'text/html', body: STILL }));
      const page = await ctx.newPage();
      const label = `${c.name} · ${m.name} · ${look} · ${c.width}x${c.height} -> ${c.width}x${c.keys}`;
      try {
        await page.goto(base.replace(/\/$/, '') + '/', { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.menu', { timeout: 20000 });
        // The app's marks step back 2.5 s after the opening mark lifts with no hand on it (App.tsx CALM_AFTER). On a slow host the mark
        // lifts late, so wait for it to go, then touch the app to bring the marks back, and press at once.
        await page.waitForSelector('#opening', { state: 'detached', timeout: 20000 }).catch(() => undefined);
        // WebKit on a slow runner can lift the mark after the touch, so the marks step back again under the press and the wake
        // strip (styles.css .wake) takes it: wake and press again, a few times, before calling it a failure (run 49809662387).
        await pressTalk(page);
        // The curtain is the connection screen (owner 2026-12-19): with no text field in it there are no keys to meet, and nothing to measure.
        if (!(await page.waitForSelector('.curtain[data-state="open"] .compose input', { timeout: 6000 }).catch(() => null))) { lines.push(`SKIP ${label}: the curtain holds no text field`); await ctx.close(); continue; }
        await page.waitForTimeout(1200);
        // A talk with its history, as a person coming back has it: it fills the curtain on every class, so the talk has room to give
        // the keys. One exchange stopped filling the tallest phone once the taps took one row (12-15): its curtain then ended above
        // the keys' line and grew down to it, and nothing was left to give way.
        for (const said of ['good morning', 'what did you read this morning']) {
          await page.fill('.compose input', said);
          await page.keyboard.press('Enter');
          await page.waitForSelector('.curtain .choices .btn', { timeout: 10000 });
          await page.waitForTimeout(2200);
        }
        await page.evaluate(() => { document.querySelector('.curtain .choices')?.setAttribute('data-scope', ''); document.activeElement?.blur(); });
        await page.waitForTimeout(400);
        const calm = await page.evaluate(read);
        // The keys come up under a finger on the line.
        await page.evaluate(() => { window.__rec = []; window.__watch(1100); });
        await page.focus('.compose input');
        if (m.window) {
          // iOS reports a pan first (measured on the installed app: ~300 px, gone in 0.3 s) while the window already shrinks to the keys.
          await page.evaluate(() => { window.__sync = true; });
          await page.setViewportSize({ width: c.width, height: c.keys });
          await page.evaluate(() => window.__keys(innerHeight, 300));
          await page.waitForTimeout(250);
          await page.evaluate(() => window.__keys(innerHeight, 0));
        } else await page.evaluate(([h, top]) => window.__keys(h, top), [c.keys, m.pan]);
        await page.waitForTimeout(1200);
        const keys = await page.evaluate(read);
        const rise = await page.evaluate(() => window.__rec);
        if (out) {
          // The keyboard drawn where it would be, for whoever opens the screen.
          await page.evaluate((top) => { const d = document.createElement('div'); d.id = 'kb-stand'; d.style.cssText = `position:fixed;left:0;right:0;top:${top}px;bottom:0;background:#4a4a50;z-index:99999`; document.body.appendChild(d); }, Math.ceil(keys.vv.bottom));
          mkdirSync(out, { recursive: true });
          await page.screenshot({ path: join(out, `${c.name}-${m.name}-${look}.png`) });
          await page.evaluate(() => document.getElementById('kb-stand')?.remove());
        }
        // The talk's two ends: with the keys up, the taps stay whole and reachable at both.
        const scrolled = {};
        for (const where of ['top', 'end']) {
          await page.evaluate((w) => { const t = document.querySelector('.talk'); t.scrollTop = w === 'top' ? 0 : t.scrollHeight; }, where);
          await page.waitForTimeout(150);
          scrolled[where] = (await page.evaluate(read)).chips;
        }
        // The keys go.
        await page.evaluate(() => document.activeElement?.blur());
        if (m.window) await page.setViewportSize({ width: c.width, height: c.height });
        else await page.evaluate(([h]) => window.__keys(h, 0), [c.height]);
        await page.waitForTimeout(1200);
        const back = await page.evaluate(read);
        const wrong = judge({ ...calm, vh: c.height }, { ...keys, rise, scrolled, after: { data: back.data, body: back.body.height, canopy: back.canopy } });
        lines.push(`${wrong.length ? 'FAIL' : 'PASS'} ${label}${wrong.length ? '\n' + wrong.map((w) => '  - ' + w).join('\n') : ''}`);
        if (wrong.length) ok = false;
      } catch (e) {
        ok = false;
        lines.push(`FAIL ${label}\n  - ${String(e.message)}`); await page.screenshot({ path: '/tmp/claude-0/s/196467554684/scratchpad/kb-fail.png' }).catch(() => {});
      }
      await ctx.close();
    }
  } finally { await browser.close(); }
  lines.push(`KEYBOARD-CHECK: ${ok ? 'PASS' : 'FAIL'}`);
  return { ok, lines };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), val = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const base = a.find((x) => /^https?:\/\//.test(x));
  if (!base) { console.error('usage: node tools/iphone/keyboard.mjs <url> [--engine chromium|webkit] [--out <dir>]\nKEYBOARD-CHECK: FAIL — no url'); process.exit(2); }
  const r = await run({ base, engine: val('--engine') ?? 'chromium', out: val('--out') });
  console.log(r.lines.join('\n'));
  process.exit(r.ok ? 0 : 1);
}
