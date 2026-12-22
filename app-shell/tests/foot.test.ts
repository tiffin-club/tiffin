import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOOT_UP_MAX, footUp } from '../web/src/safe.js';

/*
 * Owner 2026-12-22: Focus's ✕ lay on a page's own words ("Rises 4:18"). A page that keeps no safe box (safe.ts) is not
 * moved: the app's foot (✕ and the page's name) stands up clear of its words instead.
 */
const exit = { x: 26, y: 836, w: 44, h: 44 }, place = { x: 530, y: 836, w: 380, h: 44 };
const read = (f: string): string => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

describe('Focus\'s foot stands clear of what the page says', () => {
  it('stays where it is while nothing is under it', () => {
    expect(footUp(exit, [])).toBe(0);
    expect(footUp(exit, [{ x: 30, y: 780, w: 90, h: 20 }, { x: 200, y: 850, w: 120, h: 20 }])).toBe(0);
  });
  it('stands above the line it lay on, with room between', () => {
    expect(footUp(exit, [{ x: 30, y: 840, w: 70, h: 18 }])).toBe(48);
  });
  it('moves only the mark that lies on them: the name in the middle stays at the foot', () => {
    expect(footUp(place, [{ x: 30, y: 840, w: 70, h: 18 }])).toBe(0);
  });
  it('goes past every line stacked there, never onto the next one', () => {
    expect(footUp(exit, [{ x: 30, y: 840, w: 70, h: 18 }, { x: 28, y: 780, w: 180, h: 56 }])).toBe(108);
  });
  it('does not climb into a page that is words all the way up, nor trust a number that is none', () => {
    expect(footUp(exit, Array.from({ length: 20 }, (_, i) => ({ x: 20, y: 500 + i * 20, w: 300, h: 18 })))).toBe(0);
    expect(footUp(exit, [{ x: Number.NaN, y: 840, w: 70, h: 18 }])).toBe(0);
    expect(FOOT_UP_MAX).toBeLessThanOrEqual(240);
  });
  it('is told where the words are, never what they say, and moves by transform alone', () => {
    expect(read('src/play/bridge.client.js')).toMatch(/say\(\{ tiffin: "words", at: at \}\)/);
    expect(read('web/src/styles.css')).toMatch(/\.focus-exit, \.place \{ translate: 0 calc\(-1 \* var\(--foot-up, 0px\)\); \}/);
  });
});
