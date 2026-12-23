import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';

/*
 * State A is looked at (docs/INTERACTION_SPEC.md §1): out of Focus no press of a person's reaches the page. A page that presses
 * its own button as it starts (`el.click()` on the first swatch, which builds the scene) is not a person: the bridge took that
 * click too, so a car made that way was only its shadow in tiffin and whole everywhere else (12-23).
 */
let chromium: { launch: () => Promise<any> } | null = null;
try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { /* not installed */ }
const BRIDGE = JSON.parse(bridgeModule().match(/= (".*");\n$/)![1]!);

const PAGE = '<style>body{margin:0}button{position:fixed;inset:0;width:100%;height:100%}</style><body><button>paint</button>'
  + '<script>window.__clicks = 0; window.__said = []; addEventListener("message", function (e) { if (e.data && e.data.tiffin) window.__said.push(e.data.tiffin); });'
  + 'var b = document.querySelector("button"); b.onclick = function () { window.__clicks++; }; b.click();'
  + 'b.dispatchEvent(new MouseEvent("click", { bubbles: true }));</script>';

describe.skipIf(!chromium)('a click the page makes itself', { timeout: 30_000 }, () => {
  const run = async (tap: boolean) => {
    const browser = await chromium!.launch();
    try {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 700 } })).newPage();
      await page.setContent(`<!doctype html><html><head><script>${BRIDGE}</script>${PAGE}`);
      if (tap) await page.mouse.click(200, 300);
      await page.waitForTimeout(50);
      return await page.evaluate('({ clicks: window.__clicks, enter: window.__said.filter(function (t) { return t === "enter"; }).length })') as { clicks: number; enter: number };
    } finally { await browser.close(); }
  };
  it('reaches the page out of Focus, and never asks the app for Focus', async () => {
    expect(await run(false)).toEqual({ clicks: 2, enter: 0 });
  });
  it('leaves a person\'s own tap as it was: kept from the page, and the way into Focus', async () => {
    expect(await run(true)).toEqual({ clicks: 2, enter: 1 });
  });
});
