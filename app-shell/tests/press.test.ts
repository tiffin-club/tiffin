import { describe, expect, it } from 'vitest';
import { givesAt, goesIn, PRESS, pressEase } from '../web/src/press.js';

describe('the press of every button', () => {
  it('takes four pixels off each way, whatever the size, and no more than that off a small one', () => {
    for (const [w, h] of [[132, 64], [342, 56], [56, 56]] as const) { const [x, y] = givesAt(w, h); expect(w - w * x).toBeCloseTo(4); expect(h - h * y).toBeCloseTo(4); }
    expect(givesAt(24, 24)).toEqual([1 - 4 / 48, 1 - 4 / 48]);
  });
  it('is in within 190 ms and never goes past', () => {
    const at = Array.from({ length: 60 }, (_, i) => goesIn(i * 10));
    expect(goesIn(0)).toBe(0); expect(goesIn(PRESS.ms)).toBeGreaterThan(.99); expect(Math.max(...at)).toBeLessThanOrEqual(1);
    expect(at.every((v, i) => !i || v >= at[i - 1]!)).toBe(true);
  });
  it('is told to the style as one curve from 0 to 1', () => { expect(pressEase()).toMatch(/^linear\(0, .*, 1\)$/); });
});
