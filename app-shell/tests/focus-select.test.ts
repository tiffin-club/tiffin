import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';

/*
 * State B (docs/INTERACTION_SPEC.md §1): in Focus the page has every touch, and its words can be selected again (#601). A long
 * press on a game (a canvas the page plays with) then raised iOS's selection and its Copy / Translate callout over the game
 * (owner, 2026-12-16), and then a selection ran across a game's own ship log. A page is never selected or called out,
 * on the stage or in Focus; fields and contenteditable keep theirs. Real Chromium; skipped where playwright is not installed.
 */
let chromium: { launch: () => Promise<any> } | null = null;
try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { /* not installed */ }
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)![1]!);

const GAME = '<style>html,body{margin:0;height:100%;overflow:hidden;background:#111;color:#ccc}canvas{position:fixed;inset:0;width:100%;height:100%}'
  + 'h1{position:relative;margin:0;padding:60px 20px 0;font:48px sans-serif}p{position:relative;margin:8px 20px;font:18px sans-serif}</style>'
  + '<body><canvas></canvas><h1 id="t">Block Down</h1><p>A city block, made to fall</p>'
  + '<script>document.querySelector("canvas").addEventListener("pointerdown", function () {});</script>';

describe.skipIf(!chromium)('a press in Focus', () => {
  const open = async () => {
    const browser = await chromium!.launch();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width"><script>${BRIDGE}</script>${GAME}`);
    await page.evaluate("postMessage({ tiffin: 'inside', on: true }, '*')");
    await page.waitForTimeout(50);
    return { browser, ctx, page };
  };
  const drag = async (page: any, from: [number, number], to: [number, number]) => {
    await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 8 }); await page.mouse.up();
    return page.evaluate('getSelection().toString()') as Promise<string>;
  };

  it('held on the game picks up no words (the long press iOS turns into a selection)', async () => {
    const { browser, ctx, page } = await open();
    try {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 450 }] });
      const kept = await page.evaluate("!document.getElementById('t').dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))");
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect(kept).toBe(true);
      expect(await page.evaluate("getComputedStyle(document.querySelector('canvas')).userSelect")).toBe('none');
    } finally { await browser.close(); }
  });
  it('dragged from the game across the title selects nothing', async () => {
    const { browser, page } = await open();
    try { expect(await drag(page, [300, 450], [20, 80])).toBe(''); } finally { await browser.close(); }
  });
  it('dragged across the words selects nothing either: the page is not a document to copy from (owner, 2026-12-16)', async () => {
    const { browser, page } = await open();
    try { expect(await drag(page, [24, 90], [200, 100])).toBe(''); } finally { await browser.close(); }
  });
  it('a field still takes a selection', async () => {
    const { browser, page } = await open();
    try {
      expect(await page.evaluate("(() => { const i = document.createElement('input'); i.value = 'a field'; document.body.append(i); i.select(); return i.selectionEnd - i.selectionStart; })()")).toBe(7);
      expect(await page.evaluate("!document.querySelector('input').dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }))")).toBe(false);
    } finally { await browser.close(); }
  });
});
