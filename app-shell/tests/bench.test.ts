import { describe, expect, it } from 'vitest';
import { benchOf } from '../web/src/bench.js';

/* The bench of Mine on a wide window: one work framed, and beside it a shelf with room around every work. */
describe('the bench', () => {
  it('stands where it was drawn', () => {
    expect(benchOf(1440, 900)).toEqual({ v: 1, m: 64, gap: 64, w: 549, h: 439, shelf: 699, hands: 3, small: 4 });
    expect(benchOf(1920, 945)).toMatchObject({ m: 64, gap: 96, hands: 3, small: 4 });
  });
  it('fills the window, and the shelf has the larger part of it: no work of the first ones under 180 px', () => {
    for (const [W, H] of [[1200, 700], [1280, 720], [1440, 900], [1920, 945], [1920, 1080], [2560, 1300], [3440, 1440]] as const) {
      const b = benchOf(W, H), at = `${W}x${H}`;
      expect(2 * b.m + b.w + b.gap + b.shelf, at).toBe(W); expect(b.shelf, at).toBeGreaterThan(b.w);
      expect((b.shelf - (b.hands - 1) * b.gap / 2) / b.hands, at).toBeGreaterThanOrEqual(180); expect(b.h, at).toBeGreaterThan(300);
    }
  });
});
