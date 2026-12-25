import { describe, expect, it } from 'vitest';
import { drawnIn, leadOf, rowAt, rowsOf, stagesOf, type Spot } from '../web/src/feed.js';

/* The Lounge as a feed: which work plays, and how a page stands in its card (web/src/feed.ts). */
const PHONE: Spot[] = [{ top: 56, height: 496 }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ top: 640 + Math.floor(i / 2) * 340, height: 260 }))];

describe('which work plays', () => {
  const rows = rowsOf(PHONE);
  it('reads the rows off where the works stand', () => expect(rows).toEqual([[0], [1, 2], [3, 4], [5, 6]]));
  it('is the first at the top, then the one nearest the middle of what is seen', () => {
    expect(rowAt(PHONE, rows, 0, 844, true)).toBe(0);
    expect(rowAt(PHONE, rows, 400, 1244, false)).toBe(1);
    expect(rowAt(PHONE, rows, 800, 1644, false)).toBe(2);
  });
  it('is never one mostly out of sight while another is whole in it', () => {
    const two: Spot[] = [{ top: 0, height: 700 }, { top: 740, height: 260 }];
    expect(rowAt(two, rowsOf(two), 560, 1000, false)).toBe(1);
  });
  it('gives each column its turn', () => expect([0, 1, 2, 3].map((r) => leadOf(rows, r))).toEqual([0, 2, 3, 6]));
  it('plays one, holds the next row’s and the one before, and leaves the rest their pictures', () => {
    const far = stagesOf(rows, 1);
    expect([...far].filter(([, v]) => v === 0)).toEqual([[2, 0]]);
    expect(far.get(3)).toBe(1);
    expect(far.size).toBeLessThanOrEqual(4);
    expect(stagesOf(rows, 0).get(0)).toBe(0);
    expect(stagesOf([], 0).size).toBe(0);
  });
});

describe('how a page stands in its card', () => {
  it('is laid out on the whole stage and drawn small, so Focus goes on with it as it is', () => {
    const d = drawnIn({ w: 358, h: 496 }, { w: 390, h: 844 }, true);
    expect(d).toMatchObject({ w: 390, h: 844, x: 0 });
    expect(d.s).toBeCloseTo(358 / 390);
  });
  it('covers its card, from its top and in the middle', () => {
    const d = drawnIn({ w: 200, h: 700 }, { w: 390, h: 844 }, false);
    expect(d.s * d.h).toBeCloseTo(700);
    expect(d.x).toBeCloseTo((200 - 390 * d.s) / 2);
  });
  it('is a phone’s in a small card of a wide stage, as its picture is, and the stage’s in the first', () => {
    const stage = { w: 1440, h: 900 };
    expect(drawnIn({ w: 259, h: 388 }, stage, false)).toMatchObject({ w: 390, h: 844 });
    expect(drawnIn({ w: 825, h: 515 }, stage, true)).toMatchObject({ w: 1440, h: 900 });
  });
});
