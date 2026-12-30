import { describe, expect, it } from 'vitest';
import { benchOf } from '../web/src/bench.js';

/* The bench of Mine on a wide window, at the sizes the screen design was drawn at. */
describe('the bench', () => {
  it('stands where it was drawn', () => {
    expect(benchOf(1700, 1056)).toMatchObject({ m: 40, w: 973, h: 608, hands: 3, small: 5 });
    expect(benchOf(1440, 900)).toEqual({ v: 1, m: 40, w: 806, h: 504, shelf: 506, hands: 3, small: 5 });
  });
  it('leaves the shelf its room on a low window and a very wide one', () => {
    for (const [W, H] of [[1200, 700], [1280, 720], [1920, 1080], [2560, 1300], [3440, 1440]] as const) { const b = benchOf(W, H); expect(2 * b.m + b.w + 48 + b.shelf).toBe(W); expect(b.shelf).toBeGreaterThanOrEqual(Math.round(420 * b.v) - 1); }
  });
  it('keeps the same shape for the only work there is, never a band across the window', () => { expect(benchOf(1440, 900, true)).toMatchObject({ w: 806, h: 504 }); });
});
