import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { forLook } from '../src/make/critic.js';
import { GEOMETRY, type Defect } from '../src/make/geometry.js';
import { FLOOR_CSS, ROW, withFloor } from '../src/make/safe.js';
import { PLAYBOOK } from '../src/page/make.js';
import { GUIDE } from '../src/hermes/gateway.js';
import { MAKE } from '../src/make/maker.js';

/*
 * G5 of the 2026-12-16 3D comparison, Block Down on 390 by 844: a "13% destroyed" readout set on its own at the top
 * right lay over the title once the app's rail took its room, and the page ran 21 pixels off the left. Every page is
 * told the top row, it is served (and looked at) with a floor that keeps it from scrolling sideways, and the look
 * names the collision on the screen it happened on.
 */
describe('the top row and the floor', () => {
  it('every hand that writes a page is told the top row: the playbook, the keeper\'s maker and Hermes\'s guide', () => {
    expect(ROW).toMatch(/one flex row with a gap, the title's box with min-width: 0/);
    expect(ROW).toMatch(/below var\(--tf-safe-top, 0px\) and ends before var\(--tf-safe-right, 0px\)/);
    expect(ROW).toMatch(/never positioned on its own \(fixed or absolute\) where the title is/);
    for (const told of [PLAYBOOK, GUIDE, String(MAKE)]) expect(told).toContain(ROW);
  });
  it('the floor goes first in the head, on one line, so the page keeps its line numbers', () => {
    const html = '<!doctype html><html><head>\n<style>body{overflow:visible}</style></head><body>x</body></html>';
    const floored = withFloor(html);
    expect(floored).toBe(`<!doctype html><html><head><style id="tiffin-floor">${FLOOR_CSS}</style>\n<style>body{overflow:visible}</style></head><body>x</body></html>`);
    expect(floored.split('\n')).toHaveLength(html.split('\n').length);
    expect(forLook(html)).toContain(FLOOR_CSS);
  });
});

type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
async function found(html: string): Promise<{ d: Defect[]; scrollX: number /* 0: html and body hide sideways overflow, so a finger cannot pan the page */ }> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.setContent(forLook(html));
    await page.waitForTimeout(150);
    const d = (await page.evaluate(GEOMETRY('front'))) as Defect[];
    const scrollX = (await page.evaluate("['documentElement','body'].every(function(k){return getComputedStyle(document[k]).overflowX==='hidden'})?0:1")) as number;
    return { d, scrollX };
  } finally { await page.close(); }
}
const SHELL = (css: string, top: string): string => `<!doctype html><html><head><style>html,body{margin:0;height:100%;background:#111;color:#fff;font:16px sans-serif}h1{font-size:40px;margin:0;line-height:1}#pct{font-size:44px;color:#FF4D2E;line-height:1}${css}</style></head><body><section class="face front">${top}<p style="position:absolute;left:24px;top:520px;width:250px;font-size:22px">Tap anywhere to strike.</p></section></body></html>`;

describe.skipIf(!browser)('on the 390 by 844 screen, with the app\'s safe box', () => {
  it('Block Down as it was made: the readout on its own at the top right lies over the title', async () => {
    const was = SHELL('header{position:absolute;left:24px;top:calc(24px + var(--tf-safe-top,0px))}#hud{position:fixed;right:calc(24px + var(--tf-safe-right,0px));top:calc(24px + var(--tf-safe-top,0px));text-align:right}',
      '<header><h1>Block Down</h1></header><div id="hud"><div id="pct">13%</div><small>destroyed</small></div>');
    expect((await found(was)).d.map((x) => x.kind)).toContain('TEXT_OVERLAP');
  });
  it('the top row: title and readout side by side, inside the safe box, nothing over the title and no sideways scroll', async () => {
    const row = SHELL('.top{position:absolute;left:24px;right:calc(24px + var(--tf-safe-right,0px));top:calc(24px + var(--tf-safe-top,0px));display:flex;gap:12px;align-items:flex-start}.top h1{min-width:0;flex:1}.hud{flex:none;text-align:right}',
      '<div class="top"><h1>Block Down</h1><div class="hud"><div id="pct">13%</div><small>destroyed</small></div></div>');
    const { d, scrollX } = await found(row);
    expect(d.map((x) => x.kind).filter((k) => ['TEXT_OVERLAP', 'OCCLUDED', 'OFF_SCREEN', 'H_OVERFLOW'].includes(k))).toEqual([]);
    expect(scrollX).toBe(0);
  });
  it('a page 21 pixels off the left does not scroll sideways once served with the floor', async () => {
    const off = SHELL('html,body{overflow:visible}.wide{position:absolute;left:-21px;top:300px;width:431px;height:40px;background:#333}', '<h1 style="position:absolute;left:24px;top:120px">Block Down</h1><div class="wide"></div>');
    expect((await found(off)).scrollX).toBe(0);
  });
});
