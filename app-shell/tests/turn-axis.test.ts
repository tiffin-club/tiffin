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

describe.skipIf(!chromium)('a still tap on the page: the page\'s out of Focus, the marks up in it', () => {
  const tap = async (html: string, tell: object[], at: [number, number]) => {
    const browser = await chromium!.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><script>${BRIDGE}</script>${html}`);
      await page.evaluate("window.__got = []; addEventListener('message', function (e) { if (e.data && e.data.tiffin) window.__got.push(e.data.tiffin); });");
      for (const m of tell) await page.evaluate('postMessage(' + JSON.stringify(m) + ", '*')");
      await page.waitForTimeout(50);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at[0] + 3, y: at[1] + 2 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(50);
      return { got: (await page.evaluate('window.__got')) as string[], moves: (await page.evaluate('window.moves || 0')) as number };
    } finally { await browser.close(); }
  };
  // HIG Gestures: "people expect tap to activate or select an object" (docs/INTERACTION_SPEC.md §1): a tap is the page's, never a way into Focus.
  it('asks the app for nothing on a tap out of Focus, even on what the page claims, and the tap reaches the page', async () => {
    const r = await tap(CANVAS, [], [195, 350]);
    expect(r.got).not.toContain('grip');
    expect(r.got).not.toContain('up');
    expect(r.moves).toBeGreaterThan(0);
  });
  it('in Focus, a still tap on what the page does not take asks for the marks up; on what it plays with, nothing', async () => {
    expect((await tap('<body style="margin:0;height:100vh"><p>words</p>', [{ tiffin: 'inside', on: true }], [195, 350])).got).toContain('up');
    expect((await tap(CANVAS, [{ tiffin: 'inside', on: true }], [195, 350])).got).not.toContain('up');
  });
});

describe('the app goes into Focus by its button alone, and its way back keeps inside the safe area', () => {
  it('no tap on the page leads in', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(pages).not.toMatch(/'grip'/);
    expect(app).not.toMatch(/onGrip/);
  });
  it('the exit sits inside the right inset too (a phone on its side)', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.focus-exit \{[^}]*right: max\(14px, calc\(env\(safe-area-inset-right\) \+ 4px\)\)/);
  });
});

describe('the app tells the page which way its pages turn', () => {
  it('in every stage message', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages.match(/\{ tiffin: 'stage', on: [^}]*turns: axis \}/g)?.length).toBe(2);
  });
});
