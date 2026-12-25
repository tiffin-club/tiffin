import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { BOUNDARY } from '../src/make/boundary.js';
import { forLook, VIEWPORTS } from '../src/make/critic.js';
import { devicesOf } from '../src/make/devices.js';
import { GEOMETRY, type Defect } from '../src/make/geometry.js';
import { LEAN_OF, LEANS, WHOLE } from '../src/make/lean.js';
import { polishOf } from '../src/make/polish.js';
import { keepable, verdictOf } from '../src/make/verdict.js';
import { level, meant, strip } from './fixtures/lean/pages.mjs';

/*
 * A phone page that stands to the left beside a strip kept empty for the app's rail (owner 12-25). The rule runs here on
 * boxes everywhere; the measure runs on real pages where Chromium is installed: every page that keeps a strip is named,
 * and none that is off centre on purpose or stands even.
 */
type Box = [number, number, number, number, boolean?];
const leanOf = new Function(`${LEAN_OF};return leanOf`)() as (bs: Box[], W: number, H: number) => { left: number; right: number } | null;
const on = (...bs: Box[]): ReturnType<typeof leanOf> => leanOf(bs, 390, 844);

describe('the rule, on what a page shows', () => {
  it('names a page whose every part ends short of the right, down the screen', () => {
    expect(on([14, 16, 318, 40], [14, 60, 318, 760], [14, 780, 318, 828])).toEqual({ left: 14, right: 72 });
    // The two rows of controls alone: one at the top, one at the foot.
    expect(on([14, 20, 318, 60], [14, 760, 318, 804])).toEqual({ left: 14, right: 72 });
  });
  it('is silent where anything stands in the strip, or where both sides have the same room', () => {
    expect(on([14, 16, 318, 760], [340, 300, 370, 420])).toBeNull();
    expect(on([72, 16, 318, 760])).toBeNull();
    expect(on([24, 16, 366, 760])).toBeNull();
    expect(on([14, 16, 350, 760])).toBeNull();
  });
  it('is silent for a composition: set in from the left, half the width, low on the screen, a photograph', () => {
    expect(on([112, 60, 318, 760])).toBeNull();
    expect(on([20, 60, 200, 760])).toBeNull();
    expect(on([16, 560, 318, 812], [16, 20, 90, 44])).toBeNull();
    expect(on([0, 0, 318, 620, true], [24, 640, 290, 700])).toBeNull();
    expect(on()).toBeNull();
  });
});

const lean: Defect = { kind: LEANS, selector: 'div.app', px: '72px empty down the right side, 14px at the left: all of it ends at x 318', css: 'padding-right:72px', at: `${VIEWPORTS[0].name} front` };
describe('what an agent is told', () => {
  it('before it makes a page: the whole width is the page\'s, in the boundary every call carries', () => {
    expect(BOUNDARY).toContain(WHOLE);
  });
  it('at upload: the phone\'s problem, where and how to mend it, and the page is sent back once, never refused', () => {
    const look = { frameMs: 4, errors: [], defects: [lean], still: false };
    const fix = devicesOf({ ...look, screens: 1 }).phone.fixes[0]!;
    expect(fix).toMatchObject({ code: LEANS, where: 'div.app', axis: 'framing', refuses: false });
    expect(fix.fix).toMatch(/keep it$/);
    expect(polishOf('<canvas></canvas>', [], look).map((p) => p.code)).toEqual([LEANS]);
    const g = verdictOf({ html: '<canvas></canvas>', look });
    expect([g.g5, keepable(g, look)]).toEqual(['pass', true]);
  });
});

type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

describe.skipIf(!browser)('the measure, in a real browser', { timeout: 60_000 }, () => {
  const named = async (html: string, width = 390, height = 844): Promise<Defect | undefined> => {
    const page = await browser!.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    try { await page.setContent(forLook(html)); await page.waitForTimeout(100); return ((await page.evaluate(GEOMETRY('front'))) as Defect[]).find((d) => d.kind === LEANS); } finally { await page.close(); }
  };
  it.each(Object.entries(strip))('names %s', async (_, html) => { expect(await named(html)).toMatchObject({ px: expect.stringMatching(/^\d+px empty down the right side/) }); });
  it.each([...Object.entries(meant), ...Object.entries(level)])('leaves %s alone', async (_, html) => { expect(await named(html)).toBeUndefined(); });
  it('says nothing of a wider screen: a tablet and the web have their own measures', async () => { expect(await named(Object.values(strip)[0]!, 820, 1180)).toBeUndefined(); });
});
