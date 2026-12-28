import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';

/*
 * State A (docs/INTERACTION_SPEC.md §1): the app owns the axis its pages turn along, even on what the page claims (a canvas
 * it draws on, `touch-action: none`); the cross axis on a claimed element stays the page's ("keep"). In Focus the page keeps
 * everything. Real Chromium, real touch; skipped where playwright is not installed.
 */
let chromium: { launch: () => Promise<any> } | null = null;
try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { /* not installed */ }
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)![1]!);
const CANVAS = '<style>html,body{margin:0;overflow:hidden}</style><body><canvas id="c" style="touch-action:none;width:100vw;height:100vh;display:block"></canvas>'
  + "<script>window.moves=0;document.getElementById('c').addEventListener('pointermove',function(){moves++});</script>";

const drag = async (cdp: any, from: [number, number], to: [number, number], steps = 8) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= steps; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

describe.skipIf(!chromium)('the turning axis on a page that claims the finger', () => {
  const run = async (tell: object[], from: [number, number], to: [number, number]) => {
    const browser = await chromium!.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><script>${BRIDGE}</script>${CANVAS}`);
      await page.evaluate("window.__got = []; addEventListener('message', function (e) { if (e.data && e.data.tiffin) window.__got.push(e.data.tiffin); });");
      for (const m of tell) await page.evaluate('postMessage(' + JSON.stringify(m) + ", '*')");
      await page.waitForTimeout(50);
      const cdp = await ctx.newCDPSession(page);
      await drag(cdp, from, to);
      return (await page.evaluate('window.__got')) as string[];
    } finally { await browser.close(); }
  };

  it('a drag up on the canvas turns the page: the app has the up-and-down axis', async () => {
    const got = await run([], [195, 550], [195, 150]);
    expect(got).toContain('drag');
    expect(got).toContain('release');
  });
  it('a drag sideways on the canvas stays the page\'s on an up-and-down tab', async () => {
    expect(await run([], [60, 350], [330, 360])).not.toContain('drag');
  });
  it('on a sideways tab the app has the sideways axis, and up and down stays the page\'s', async () => {
    const stage = { tiffin: 'stage', on: true, turns: 'x' };
    expect(await run([stage], [330, 350], [60, 360])).toContain('drag');
    expect(await run([stage], [195, 550], [195, 150])).not.toContain('drag');
  });
  it('in Focus (State B) the page keeps every drag', async () => {
    expect(await run([{ tiffin: 'inside', on: true }], [195, 550], [195, 150])).not.toContain('drag');
  });
});

// State A is looked at, State B is played (docs/INTERACTION_SPEC.md §1, owner 12-19): out of Focus a tap on the page is the way in
// and nothing of it reaches the page; in Focus every tap and drag is the page's, and a pull down from its top edge leads out.
const PLAYED = '<style>html,body{margin:0;overflow:hidden}</style><body><canvas id="c" style="touch-action:none;width:100vw;height:100vh;display:block"></canvas>'
  + "<script>window.moves=0;window.taps=0;var c=document.getElementById('c');c.addEventListener('pointermove',function(){moves++});c.addEventListener('pointerdown',function(){taps++});c.addEventListener('click',function(){taps++});</script>";

describe.skipIf(!chromium)('a tap on the page: the way into Focus out of it, the page\'s in it', () => {
  const open = async (html: string) => {
    const browser = await chromium!.launch();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><script>${BRIDGE}</script>${html}`);
    await page.evaluate("window.__got = []; addEventListener('message', function (e) { if (e.data && e.data.tiffin) window.__got.push(e.data.tiffin); });");
    const cdp = await ctx.newCDPSession(page);
    const tell = async (m: object) => { await page.evaluate('postMessage(' + JSON.stringify(m) + ", '*')"); await page.waitForTimeout(20); };
    const tap = async (at: [number, number]) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(60);
    };
    const seen = async () => ({ got: (await page.evaluate('window.__got')) as string[], taps: (await page.evaluate('window.taps || 0')) as number, moves: (await page.evaluate('window.moves || 0')) as number });
    return { page, cdp, tell, tap, seen, close: () => browser.close() };
  };
  it('out of Focus a tap on the page asks the app in, and the page hears none of it', async () => {
    const p = await open(PLAYED);
    try {
      await p.tap([195, 350]);
      const r = await p.seen();
      expect(r.got).toContain('enter');
      expect(r.taps).toBe(0);
    } finally { await p.close(); }
  });
  it('the second tap of a double tap is the way in too, never the page\'s', async () => {
    const p = await open(PLAYED);
    try {
      await p.tap([195, 350]);
      await p.tell({ tiffin: 'inside', on: true });
      await p.tap([195, 350]);
      expect((await p.seen()).taps).toBe(0);
    } finally { await p.close(); }
  });
  it('in Focus every tap and drag is the page\'s, and the app is asked for nothing', async () => {
    const p = await open(PLAYED);
    try {
      await p.tell({ tiffin: 'inside', on: true });
      await p.page.waitForTimeout(500);
      await p.tap([195, 350]);
      await drag(p.cdp, [60, 350], [330, 360]);
      const r = await p.seen();
      expect(r.taps).toBeGreaterThan(0);
      expect(r.moves).toBeGreaterThan(0);
      expect(r.got).not.toContain('enter');
      expect(r.got).not.toContain('down');
      expect(r.got).not.toContain('up');
    } finally { await p.close(); }
  });
  it('in Focus a pull down from the top edge asks the app out; one from lower down stays the page\'s', async () => {
    const p = await open(PLAYED);
    try {
      await p.tell({ tiffin: 'inside', on: true });
      await drag(p.cdp, [195, 300], [195, 600]);
      expect((await p.seen()).got).not.toContain('down');
      await drag(p.cdp, [195, 20], [195, 320]);
      expect((await p.seen()).got).toContain('down');
    } finally { await p.close(); }
  });
});

describe('the app goes into Focus by a tap on the page or its button, and its way back stands at the top right', () => {
  it('the bridge\'s enter and down are the app\'s way in and out, never a toggle', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages).toMatch(/m\.tiffin === 'enter'/);
    expect(pages).toMatch(/m\.tiffin === 'down'/);
    expect(pages).not.toMatch(/'grip'|'up'/);
  });
  it('the way back sits at the bottom left, inside the insets, clear of the rail (owner 12-20)', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.focus-exit \{[^}]*bottom: calc\(var\(--safe-bottom\) \+ 20px\);[^}]*left: max\(12px, calc\(env\(safe-area-inset-left\) \+ 4px\)\);[^}]*width: 44px; height: 44px;/);
  });
});

describe('the app tells the page which way its pages turn', () => {
  it('in every stage message', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    // The frame's load, the turn, the Lounge's frame taken into Focus (focus-goes-on.test.ts), and a page started again there (pause.test.ts).
    expect(pages.match(/\{ tiffin: 'stage', on: [^}]*turns: axis \}/g)?.length).toBe(4);
  });
});
