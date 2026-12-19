import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';

/*
 * State B (docs/INTERACTION_SPEC.md §1): in Focus the page has every touch. A stroke drawn on what the page claims (a sketch
 * pad listening for the moving finger) ran about 35 px and stopped: nothing held the finger, so the browser took the drag as a
 * pan and cancelled the page's pointer. In Focus the bridge keeps a drag on what the page claims, where nothing in it scrolls
 * that way. Run in real Chromium with real touch events; where playwright is not installed it is skipped.
 */
let chromium: { launch: () => Promise<any> } | null = null;
try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { /* not installed */ }
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)![1]!);

const PAD = '<style>html,body{margin:0;overflow:hidden;height:100%}canvas{display:block;width:100%;height:100%}</style><body><canvas></canvas>'
  + '<script>window.__moves = 0; window.__cancel = 0; var c = document.querySelector("canvas");'
  + 'c.addEventListener("pointermove", function () { window.__moves++; }); c.addEventListener("pointercancel", function () { window.__cancel++; });</script>';
const LIST = '<style>html,body{margin:0}</style><body><div style="height:3000px">a long list</div>';

describe.skipIf(!chromium)('a stroke in Focus', () => {
  const run = async (html: string, focus: boolean, from: [number, number], to: [number, number]) => {
    const browser = await chromium!.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><script>${BRIDGE}</script>${html}`);
      if (focus) await page.evaluate("postMessage({ tiffin: 'inside', on: true }, '*')");
      // Past the moment after Focus begins, when a press is still the second tap of the double tap that led in (bridge SECOND).
      await page.waitForTimeout(focus ? 500 : 50);
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1] }] });
      for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + ((to[0] - from[0]) * i) / 12, y: from[1] + ((to[1] - from[1]) * i) / 12 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return await page.evaluate('({ moves: window.__moves, cancel: window.__cancel, top: scrollY })') as { moves: number; cancel: number; top: number };
    } finally { await browser.close(); }
  };

  it('runs whole on a sketch pad, up and down as well as across', async () => {
    for (const [from, to] of [[[200, 500], [200, 150]], [[60, 300], [330, 320]]] as [[number, number], [number, number]][]) {
      const got = await run(PAD, true, from, to);
      expect(got.cancel).toBe(0);
      expect(got.moves).toBeGreaterThanOrEqual(10);
    }
  });
  it('still scrolls a page that scrolls', async () => {
    const got = await run(LIST, true, [200, 500], [200, 150]);
    expect(got.top).toBeGreaterThan(0);
  });
});
