import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';

/*
 * Owner 12-10 (real phone): a vertical swipe on a page, above all its back face, was taken by the page or by the app at the
 * wrong moment. The bridge hands a vertical drag to the app only when nothing under the finger can still scroll, and:
 *  - a page whose html or body hides overflow (the contract: nothing scrolls) has nothing a finger can scroll, however
 *    tall its content measures, so its swipe is the app's;
 *  - a scroller that was still moving a moment ago (the hand just ran it to its end) keeps the next touch, so a flick that
 *    reaches the end does not turn the page on the same breath.
 * Run in real Chromium with real touch events; where playwright is not installed it is skipped.
 */
let chromium: { launch: () => Promise<any> } | null = null;
try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { /* not installed */ }
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)![1]!);

const swipe = async (cdp: any, from: number, to: number, steps = 6) => {
  const pt = (y: number) => [{ x: 200, y }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from) });
  for (let i = 1; i <= steps; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from + ((to - from) * i) / steps) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

describe.skipIf(!chromium)('a vertical swipe in a played page', () => {
  const run = async (html: string, act: (page: any, cdp: any) => Promise<void>) => {
    const browser = await chromium!.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><script>${BRIDGE}</script>${html}`);
      await page.evaluate("window.__got = []; addEventListener('message', function (e) { if (e.data && e.data.tiffin) window.__got.push(e.data.tiffin); });");
      const cdp = await ctx.newCDPSession(page);
      await act(page, cdp);
      return (await page.evaluate('window.__got')) as string[];
    } finally { await browser.close(); }
  };

  it('is the app’s on a page that hides overflow, however tall it measures', async () => {
    const got = await run('<style>html,body{margin:0;overflow:hidden}</style><body><div style="height:3000px">tall</div>', (_p, cdp) => swipe(cdp, 500, 200));
    expect(got).toContain('drag');
    expect(got).toContain('release');
  });
  it('stays the page’s where the page itself scrolls', async () => {
    const got = await run('<style>html,body{margin:0}</style><body><div style="height:3000px">tall</div>', (_p, cdp) => swipe(cdp, 500, 200));
    expect(got).not.toContain('drag');
  });
  it('stays the scroller’s while it moves, and turns to the app once it has rested at its end', async () => {
    const html = '<style>html,body{margin:0;overflow:hidden}#s{height:600px;overflow:auto}</style><body><div id="s"><div style="height:2000px">detail</div></div>';
    const atEnd = async (page: any) => { await page.evaluate("var s = document.getElementById('s'); s.scrollTop = s.scrollHeight;"); };
    const moving = await run(html, async (page, cdp) => { await atEnd(page); await swipe(cdp, 500, 200); });
    expect(moving).not.toContain('drag');
    const rested = await run(html, async (page, cdp) => { await atEnd(page); await page.waitForTimeout(450); await swipe(cdp, 500, 200); });
    expect(rested).toContain('drag');
  });
});
