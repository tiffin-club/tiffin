import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { GUIDE } from '../src/hermes/gateway.js';
import { BOUNDARY } from '../src/make/boundary.js';
import { fatal, forLook, oneLine } from '../src/make/critic.js';
import { GEOMETRY, type Defect } from '../src/make/geometry.js';
import { MAKE } from '../src/make/maker.js';
import { PLAYBOOK } from '../src/page/make.js';
import { FRAME } from '../src/connector/frame.js';
import { told } from './told.js';

/*
 * tiffin.club and what it holds (owner 12-19, CONTENT_BOUNDARY.md): the app draws its chrome, a page draws only its
 * subject. Every call that makes a page is told so, the look names a page that draws the app's chrome, and that page is
 * never kept.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('every call that makes a page is told where the app ends', () => {
  it('the in-app maker, Hermes, the connector\'s publish_page and find_capabilities\' frame, which the plugin skill reads', async () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text).toContain(BOUNDARY);
    expect((await told()).tools.get('publish_page')!.description).toContain(BOUNDARY);
    expect(FRAME.holds.app).toBe(BOUNDARY);
    expect(read('../../CONTENT_BOUNDARY.md')).toContain('src/make/boundary.ts');
  });
  it('a page that wears the app\'s glass is never kept; its own bar, ✕, dots or arrows are advice (decision D3)', () => {
    expect(fatal({ kind: 'GLASS', px: "a small blurred glass control, the app's own material" })).toBe(true);
    expect(fatal({ kind: 'CHROME', px: 'a row of 3+ dots, as the app counts pages' })).toBe(false);
    expect(read('../../CONTENT_BOUNDARY.md')).toMatch(/Focus/);
    const d = { kind: 'GLASS', selector: 'button.turn "↻"', px: "a small blurred glass control, the app's own material", css: '', at: 'iPhone 16 front' };
    expect(oneLine({ frameMs: 4, errors: [], defects: [d] })).toMatch(/^take it out: a small blurred glass control is the app's own material.*; layout defect \{"kind":"GLASS"/);
  });
});

type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
async function chrome(body: string, css = ''): Promise<string[]> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.setContent(forLook(`<!doctype html><html><head><style>html,body{margin:0;height:100%;overflow:hidden;background:#111;color:#fff;font:16px sans-serif}${css}</style></head><body><h1 style="position:absolute;left:24px;top:200px;margin:0">The subject</h1><p style="position:absolute;left:24px;top:520px;width:250px;font-size:22px">Words of the page keep it from being empty.</p>${body}</body></html>`));
    await page.waitForTimeout(150);
    return ((await page.evaluate(GEOMETRY('front'))) as Defect[]).filter((d) => d.kind === 'CHROME' || d.kind === 'GLASS').map((d) => d.px);
  } finally { await page.close(); }
}
const dot = (x: number, y: number, w = 8, o = 1): string => `<i style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:8px;border-radius:4px;background:#fff;opacity:${o}"></i>`;

describe.skipIf(!browser)('the look names the app\'s chrome a page draws, on 390 by 844', { timeout: 30_000 }, () => {
  it('a bar fixed across the top, a ✕ at the top right, a row of dots, arrows at both sides, a small glass button', async () => {
    expect(await chrome('<header style="position:fixed;top:0;left:0;right:0;height:56px;background:#000">Moon</header>')).toEqual(['a bar fixed across the top, as the app has its header']);
    expect(await chrome('<button style="position:absolute;right:14px;top:14px">✕</button>')).toEqual(["a close mark at the top right, where the app's ✕ is"]);
    expect(await chrome('<button aria-label="Close" style="position:absolute;right:14px;top:14px;width:32px;height:32px"><svg width="12" height="12"></svg></button>')).toEqual(["a close mark at the top right, where the app's ✕ is"]);
    // Tonight's Moon's take and Claude, what shipped (staging 12-19): a counter of pages, the shown one long, the rest dim.
    expect(await chrome(dot(40, 780, 20) + dot(66, 780, 8, .4) + dot(80, 780, 8, .4) + dot(94, 780, 8, .4))).toEqual(['a row of 4 dots, as the app counts pages']);
    expect(await chrome('<p style="position:absolute;left:150px;top:90px;margin:0">○○○●○</p>')).toEqual(['a row of dots, as the app counts pages']);
    expect(await chrome('<button style="position:absolute;left:8px;top:400px">‹</button><button style="position:absolute;right:8px;top:400px">›</button>')).toEqual(['arrows at the left and right sides, as the app turns pages']);
    // Event Horizon (staging 12-19): its turn and details buttons were the app's glass.
    expect(await chrome('<button style="position:absolute;left:24px;top:600px;width:44px;height:44px;border-radius:22px;backdrop-filter:blur(10px);background:rgba(255,255,255,.1)">↻</button>')).toEqual(["a small blurred glass control, the app's own material"]);
    expect(await chrome('<div class="tk-glass" style="position:absolute;left:24px;top:600px;padding:8px;backdrop-filter:blur(14px)"><button>Save</button></div>')).toEqual(["a small blurred glass control, the app's own material"]);
  });
  it('the rest of the app\'s work (the reference review of 12-19): a bar at the foot, Back and Next with a count, words on how to use the app', async () => {
    expect(await chrome('<footer style="position:fixed;bottom:0;left:0;right:0;height:60px;background:#222">Weather · Washington</footer>')).toEqual(['a bar fixed across the bottom, as the app has its foot']);
    expect(await chrome('<div style="position:absolute;left:24px;right:24px;top:760px;display:flex;justify-content:space-between"><button>Back</button><span>1 / 12</span><button>Next →</button></div>')).toEqual(['Back and Next, as the app turns pages', 'a page count, as the app counts pages']);
    expect(await chrome('<p style="position:absolute;left:24px;top:120px;margin:0">How to read: swipe or tap Next</p>')).toEqual(['words that tell the person how to use the app']);
  });
  it('and leaves alone a score of 3 / 5 with no turning, one Next in a quiz, and a game\'s own swipe to steer', async () => {
    expect(await chrome('<b style="position:absolute;left:24px;top:120px">3 / 5</b><button style="position:absolute;left:24px;top:700px">Next</button><p style="position:absolute;left:24px;top:300px;margin:0">Swipe to steer the boat.</p>')).toEqual([]);
  });
  it('leaves the page its own: a timeline of spaced marks, a title row with no bar, one back arrow, a ✕ inside words, a glass pane', async () => {
    // Artemis: II III IV V along a line, 70 px apart.
    expect(await chrome([40, 110, 180, 250].map((x) => dot(x, 640)).join(''))).toEqual([]);
    expect(await chrome('<div style="position:absolute;top:24px;left:24px;right:24px;display:flex;justify-content:space-between"><b>Block Down</b><span>13%</span></div>')).toEqual([]);
    expect(await chrome('<button style="position:absolute;left:8px;top:400px">‹</button>')).toEqual([]);
    expect(await chrome('<button style="position:absolute;left:24px;top:700px;width:200px">Start race ×</button>')).toEqual([]);
    expect(await chrome('<div style="position:absolute;left:24px;right:24px;top:300px;height:160px;border-radius:20px;backdrop-filter:blur(14px)"><button>Buy</button></div>')).toEqual([]);
  });
});
