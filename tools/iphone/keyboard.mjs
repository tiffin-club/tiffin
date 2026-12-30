// Where a person says what they would change, with the keyboard up, measured. A phone's keyboard shrinks what is visible; this shrinks it
// the same way, by what `window.visualViewport` reports, and reads where the line, Send and Back stand.
//   node tools/iphone/keyboard.mjs <url> [--engine chromium|webkit] [--out <dir>]
// The page is the real deployed bundle, signed out, as somebody a link brought sees it. The works under the line are a still page (STILL):
// the line is what is measured. Say so in a report.
// Last line: KEYBOARD-CHECK: PASS|FAIL|NONE. Exit 0 pass, 1 a check failed or nothing was measured, 2 usage, 3 the host has no work that takes words.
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
/** Light is run in Safari only, on every class. */
export const LOOKS = ['dark', 'light'];
/** How the keyboard takes the screen: Safari keeps its window and pans the visible area; a Home Screen app's window shrinks to the keys. */
export const MODES = [
  { name: 'safari', pan: 0 },
  { name: 'safari-panned', pan: 64 },
  { name: 'home-screen', pan: 0, window: true },
];

/**
 * What plays under the line here. A Lounge work that draws 3D gives no frame for seconds where there is no GPU, and the press then never
 * finds its button still (run 51071464203). The real works are played by the iPhone classes and by signed-out.mjs.
 */
export const STILL = '<!doctype html><meta name="viewport" content="width=device-width"><title>still</title><body style="margin:0;height:100vh;background:#345">';
/** A played work's own document, not its files. */
export const isPage = (url) => /^\/play\/pg_[a-z0-9]+\/?$/.test(url.pathname);

/** How far over the keys the line may stand, and how much of the screen a finger needs of a button. */
const NEAR = 40, FINGER = 44;
/** What the line must be with the keys up; each string is one thing that is wrong. `calm`: before them, `keys`: with them, `long`: with five lines written, `after`: once they are gone. */
export function judge({ calm, keys, long, after }) {
  const wrong = [];
  for (const [when, k] of [['the keys up', keys], ['five lines written', long]]) {
    if (!k.typing) wrong.push(`${when}: the field has lost the keys`);
    if (k.line.bottom > k.vv.bottom + 0.5) wrong.push(`${when}: the line goes ${(k.line.bottom - k.vv.bottom).toFixed(0)}px under the keys`);
    if (k.vv.bottom - k.line.bottom > NEAR) wrong.push(`${when}: the line stands ${(k.vv.bottom - k.line.bottom).toFixed(0)}px over the keys`);
    for (const [name, b] of [['the field', k.field], ['Send', k.send], ['Back', k.back]]) {
      if (!b) { wrong.push(`${when}: ${name} is not there`); continue; }
      if (b.top < k.vv.top - 0.5 || b.bottom > k.vv.bottom + 0.5) wrong.push(`${when}: ${name} is out of sight (${b.top}..${b.bottom} in ${k.vv.top}..${k.vv.bottom})`);
      if (!b.seen) wrong.push(`${when}: ${name} is not what a touch at its middle reaches`);
      if (name !== 'the field' && Math.min(b.width, b.height) < FINGER) wrong.push(`${when}: ${name} is ${b.width}x${b.height}, less than a finger`);
    }
    if (k.sideways > 1) wrong.push(`${when}: the page scrolls sideways by ${k.sideways}px`);
  }
  if (Math.abs(after.line.bottom - calm.line.bottom) > 1) wrong.push(`the line did not return (${calm.line.bottom} -> ${after.line.bottom})`);
  return wrong;
}

/** Reads the line's parts, the visible area, and what a touch reaches at each. */
const read = () => {
  const vv = window.visualViewport, box = (s) => {
    const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { top: +b.top.toFixed(1), bottom: +b.bottom.toFixed(1), width: +b.width.toFixed(1), height: +b.height.toFixed(1), seen: Boolean(at && (e.contains(at) || at.contains(e))) };
  };
  return { vv: { top: vv.offsetTop, bottom: vv.offsetTop + vv.height }, line: box('.tk-line'), field: box('.tk-line textarea'), send: box('.tk-send'), back: box('.tk [aria-label="Back"]'), typing: document.activeElement === document.querySelector('.tk-line textarea'), sideways: document.documentElement.scrollWidth - innerWidth };
};

function engineOf(name) {
  const here = createRequire(import.meta.url), there = createRequire(join(process.cwd(), 'noop.js'));
  for (const [r, pkg] of [[there, 'playwright'], [there, 'playwright-core'], [here, 'playwright'], [here, 'playwright-core']]) {
    try { const lib = r(pkg); if (lib[name]) return lib[name]; } catch { /* next */ }
  }
  throw new Error('playwright is not installed here (npm i playwright-core, or run it from a folder that has it)');
}

/** From the link's work to the line: the pencil comes once a hand has been on the work twice and rests (app-shell/web/src/Guest.tsx). */
export async function toTheLine(page, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      for (let t = 0; t < 2; t++) { await page.evaluate(() => window.postMessage({ tiffin: 'touch' }, '*')); await page.waitForTimeout(300); }
      await page.waitForTimeout(1200); await page.click('.focus-say', { timeout: 5000 }); await page.waitForSelector('.tk-line textarea', { timeout: 5000 }); return i;
    } catch (e) { if (i >= tries) throw e; }
  }
}

/** A work of the Lounge anybody may make their own of. */
/** The first work of the Lounge that takes what a person says, signed out; none where the host shows only works that do not (Hermes). */
export async function aWork(get, base) {
  const r = await get(`${base}/api/feed`); if (!r.ok()) throw new Error(`the Lounge answered ${r.status()}`);
  for (const { id } of (await r.json()).pages ?? []) { if (!/^pg_/.test(id)) continue; const a = await get(`${base}/api/pages/${id}/asks`); if (a.ok() && (await a.json()).may) return id; }
  return null;
}
async function workOf(browser, at) { const ctx = await browser.newContext(); try { return await aWork((u) => ctx.request.get(u), at); } finally { await ctx.close(); } }

/** Runs every class in every mode against `base`; returns the lines to print, and whether all passed. */
export async function run({ base, engine = 'chromium', out, classes = CLASSES }) {
  // Through the agent's proxy (a cloud session) the browser goes out by it and trusts its certificate; a local page needs neither.
  const via = !/^https?:\/\/(localhost|127\.)/.test(base) ? process.env.HTTPS_PROXY || process.env.https_proxy : undefined;
  const at = base.replace(/\/$/, ''), browser = await engineOf(engine).launch(via ? { proxy: { server: via } } : {}), lines = []; let ok = true, measured = 0;
  try {
    const scenarios = [...classes.flatMap((c) => MODES.map((m) => ({ c, m, look: 'dark' }))), ...classes.map((c) => ({ c, m: MODES[0], look: 'light' }))];
    const its = await workOf(browser, at); if (!its) return { ok: false, none: true, lines: ['KEYBOARD-CHECK: NONE — no work of this Lounge takes what a person says, so there is no line to measure'] };
    for (const { c, m, look } of scenarios) {
      const ctx = await browser.newContext({ viewport: { width: c.width, height: c.height }, deviceScaleFactor: 2, hasTouch: true, ...(via ? { ignoreHTTPSErrors: true } : {}), ...(engine === 'chromium' ? { isMobile: true } : {}) });
      await ctx.addInitScript((look) => {
        // A work in its own frame has no storage, and no line in it.
        try { localStorage.setItem('tiffin.look', look); localStorage.setItem('tiffin.greeted', '1'); } catch { return; }
        // The visible area as a phone reports it: a stand-in `visualViewport` the check moves. In Safari the window stays as it is; as a Home
        // Screen app (`__sync`) the visible area follows the window, which shrinks to the keys.
        const t = new EventTarget(), at = { h: null }, vv = { get width() { return innerWidth; }, get height() { return at.h ?? innerHeight; }, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1, addEventListener: (...a) => t.addEventListener(...a), removeEventListener: (...a) => t.removeEventListener(...a) };
        const fire = () => { t.dispatchEvent(new Event('resize')); t.dispatchEvent(new Event('scroll')); };
        window.__keys = (h, top) => { at.h = h; vv.offsetTop = top; fire(); }; window.__sync = false;
        addEventListener('resize', () => { if (window.__sync) { at.h = null; vv.offsetTop = 0; fire(); } });
        Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
      }, look);
      await ctx.route(isPage, (r) => r.fulfill({ contentType: 'text/html', body: STILL }));
      const page = await ctx.newPage(), label = `${c.name} · ${m.name} · ${look} · ${c.width}x${c.height} -> ${c.width}x${c.keys}`, shot = async (name) => { if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: join(out, `${c.name}-${m.name}-${look}${name}.png`) }); } };
      try {
        await page.goto(`${at}/?p=${its}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => { const o = document.querySelector('#opening'); return !o || o.classList.contains('gone'); }, null, { timeout: 20000 }).catch(() => undefined); await page.waitForTimeout(1500);
        await toTheLine(page); await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(800);
        const calm = await page.evaluate(read);
        await page.focus('.tk-line textarea');
        if (m.window) {
          // iOS reports a pan first (~300 px, gone in 0.3 s) while the window already shrinks to the keys.
          await page.evaluate(() => { window.__sync = true; }); await page.setViewportSize({ width: c.width, height: c.keys });
          await page.evaluate(() => window.__keys(innerHeight, 300)); await page.waitForTimeout(250); await page.evaluate(() => window.__keys(innerHeight, 0));
        } else await page.evaluate(([h, top]) => window.__keys(h, top), [c.keys, m.pan]);
        await page.waitForTimeout(1200); const keys = await page.evaluate(read);
        await page.fill('.tk-line textarea', ['Make the sea warmer', 'and the boats slower', 'with the harbour lit', 'and gulls over it', 'as it was in June'].join('\n')); await page.waitForTimeout(800); const long = await page.evaluate(read);
        // The keyboard drawn where it would be, for whoever opens the screen.
        await page.evaluate((top) => { const d = document.createElement('div'); d.id = 'kb-stand'; d.style.cssText = `position:fixed;left:0;right:0;top:${top}px;bottom:0;background:#4a4a50;z-index:99999`; document.body.appendChild(d); }, Math.ceil(keys.vv.bottom)); await shot(''); await page.evaluate(() => document.getElementById('kb-stand')?.remove());
        await page.fill('.tk-line textarea', ''); await page.evaluate(() => document.activeElement?.blur());
        if (m.window) await page.setViewportSize({ width: c.width, height: c.height }); else await page.evaluate(([h]) => window.__keys(h, 0), [c.height]);
        await page.waitForTimeout(1200);
        const wrong = judge({ calm, keys, long, after: await page.evaluate(read) }); measured++;
        lines.push(`${wrong.length ? 'FAIL' : 'PASS'} ${label}${wrong.length ? '\n' + wrong.map((w) => '  - ' + w).join('\n') : ''}`); if (wrong.length) ok = false;
      } catch (e) { ok = false; lines.push(`FAIL ${label}\n  - ${String(e.message).split('\n')[0]}`); await shot('-stopped').catch(() => undefined); }
      await ctx.close();
    }
  } finally { await browser.close(); }
  // What measured nothing has not passed.
  if (!measured) ok = false;
  lines.push(`KEYBOARD-CHECK: ${ok ? 'PASS' : 'FAIL'}`); return { ok, lines };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), val = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const base = a.find((x) => /^https?:\/\//.test(x));
  if (!base) { console.error('usage: node tools/iphone/keyboard.mjs <url> [--engine chromium|webkit] [--out <dir>]\nKEYBOARD-CHECK: FAIL — no url'); process.exit(2); }
  const r = await run({ base, engine: val('--engine') ?? 'chromium', out: val('--out') });
  console.log(r.lines.join('\n'));
  process.exit(r.ok ? 0 : r.none ? 3 : 1);
}
