import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fiveFit } from '../web/src/rowed.js';
import { AIR, rest, STRIP, TAB, tabAt, type Asked } from '../web/src/whole.js';

/* Owner 2027-01-02: a work is played over the whole screen of a phone too. In a real browser, by touch: tests/whole.e2e.mjs. */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const UP: Asked = { w: 402, h: 874, insets: { top: 62, right: 0, bottom: 34, left: 0 }, turned: null, lie: 0, by: null, words: [], was: null };
const LIES: Asked = { ...UP, w: 874, h: 402, insets: { top: 0, right: 62, bottom: 21, left: 62 }, turned: 'left' };
const box = (a: Asked): { x: number; y: number; w: number; h: number } => { const t = tabAt(a); return t.side === 'top' ? { x: t.at * a.w - TAB.along / 2, y: t.edge, w: TAB.along, h: TAB.deep } : { x: t.side === 'right' ? a.w - t.edge - TAB.deep : t.edge, y: t.at * a.h - TAB.along / 2, w: TAB.deep, h: TAB.along }; };

describe('where the way out stands', () => {
  it('at the side of a phone held upright, over the thumbs; at the top of one that lies, between them', () => {
    expect(tabAt(UP)).toMatchObject({ side: 'right', at: .3, edge: 0 }); expect(tabAt(LIES)).toMatchObject({ side: 'top', at: .5, edge: 0 });
    // A work turned on its side on a phone held upright: its own top is a side of the screen.
    expect(tabAt({ ...UP, lie: 1 })).toMatchObject({ side: 'right', at: .5 }); expect(tabAt({ ...UP, lie: -1 })).toMatchObject({ side: 'left', at: .5 });
  });
  it('off the words and buttons of the work, the nearest place that is clear', () => {
    const words = [{ x: 340, y: 200, w: 60, h: 120 }], b = box({ ...UP, words }); expect(b.y + b.h <= 200 || b.y >= 320).toBe(true); expect(Math.abs(b.y + 32 - 262)).toBeLessThan(110);
    const score = [{ x: 380, y: 8, w: 110, h: 30 }], t = box({ ...LIES, words: score }); expect(t.x + t.w <= 380 || t.x >= 490).toBe(true);
  });
  it('with no place clear, on the least of them; and it does not move while where it stands is clear', () => {
    const all = [{ x: 0, y: 0, w: 402, h: 400 }, { x: 370, y: 400, w: 32, h: 474 }], t = box({ ...UP, words: all }); expect(t.y).toBeGreaterThanOrEqual(400);
    const was = { side: 'right' as const, at: .5 }; expect(tabAt({ ...UP, was }).at).toBe(.5); expect(tabAt({ ...UP, was, words: [{ x: 360, y: 437, w: 40, h: 20 }] }).at).not.toBe(.5);
  });
  it('where a finger put it, whatever is there, and always whole on the screen and off the island', () => {
    const words = [{ x: 0, y: 300, w: 402, h: 300 }]; expect(tabAt({ ...UP, words, by: { side: 'left', at: .5 } })).toMatchObject({ side: 'left', at: .5 });
    for (const at of [0, 1]) for (const a of [UP, LIES]) for (const side of ['left', 'right', 'top'] as const) { const b = box({ ...a, by: { side, at } }); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(a.w); expect(b.y + b.h).toBeLessThanOrEqual(a.h); }
    expect(tabAt({ ...LIES, by: { side: 'left', at: .5 } }).edge).toBe(62); expect(tabAt({ ...LIES, by: { side: 'right', at: .5 } }).edge).toBe(0);
  });
  it('the strip has its first place where the tab stood, and is whole on the screen', () => {
    for (const long of [402, 667, 874]) for (let v = 44; v < long - 44; v += 7) { const { from, back } = rest(v, long); expect(from).toBeGreaterThanOrEqual(AIR); expect(from + STRIP).toBeLessThanOrEqual(long); const first = back ? from + STRIP - 24 : from + 24; expect(Math.abs(first - v)).toBeLessThanOrEqual(12); }
  });
});

describe('the way in', () => {
  it('has a place of its own in the row where five stand between Back and More, and the pen\u2019s where they do not', () => { expect(fiveFit(402, 1)).toBe(true); expect(fiveFit(390, 1)).toBe(true); expect(fiveFit(375, 1)).toBe(false); expect(fiveFit(402, 1.2)).toBe(false); });
  it('no work begins over the whole screen, and Escape and the system\u2019s back close it alone', () => {
    const app = read('App.tsx'); expect(app).toMatch(/if \(focus\) return \(\) => setFilled\(false\); \}, \[focus, page\?\.id\]\)/); expect(app).toMatch(/if \(wholeNow\.current\) \{ setFilled\(false\); return; \}/); expect(read('fullscreen.ts')).toMatch(/backCloses\(\(\) => now\.current\(\)\)/);
  });
  it('leaves no click behind for what comes under the finger, and keeps the finger that is on it', () => { expect(read('Whole.tsx')).toMatch(/addEventListener\('touchend', none, \{ passive: false \}\)/); expect(read('styles.css')).toMatch(/\.app \.whole :is\(button, button \*\) \{ touch-action: none; \}/); });
  it('keeps still when asked for less motion, and has no filter on what stays over a work that runs', () => {
    const css = read('styles.css'); expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.whole-tab \{ animation: none; \}/); expect(/\n\.whole-tab \{[^}]*\}/.exec(css)![0] + /\n\.whole-tab i \{[^}]*\}/.exec(css)![0]).not.toMatch(/backdrop-filter/);
  });
});
