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

describe('the app tells the page which way its pages turn', () => {
  it('in every stage message', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages.match(/\{ tiffin: 'stage', on: [^}]*turns: axis \}/g)?.length).toBe(2);
  });
});
