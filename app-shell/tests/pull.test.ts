import { describe, expect, it } from 'vitest';
import { ENOUGH, isPull, pulled, turnsOf } from '../web/src/pulling.js';

describe('a list pulled down', () => {
  it('goes down ever less, never back, and holds for a moment where it is enough', () => {
    const at = Array.from({ length: 500 }, (_, d) => pulled(d)), by = at.slice(1).map((y, i) => y - at[i]!);
    expect(at[0]).toBe(0); expect(by.every((d) => d > 0 && d < .56)).toBe(true);
    const first = at.findIndex((y) => y >= ENOUGH);
    // It takes more than a slip of the finger, and less than a third of a phone.
    expect(first).toBeGreaterThan(110); expect(first).toBeLessThan(270);
    // There it all but stands, and then gives again.
    expect(Math.max(...by.slice(first + 1, first + 22))).toBeLessThan(.12); expect(by[first + 40]).toBeGreaterThan(.12);
    expect(at.at(-1)).toBeLessThan(150);
  });
  it('is begun by a finger that plainly goes down', () => {
    expect(isPull(1, 3)).toBeNull(); expect(isPull(2, 12)).toBe(true); expect(isPull(12, 12)).toBe(false); expect(isPull(0, -12)).toBe(false);
  });
  it('is lit from the top, those of a row together, and none waits long', () => {
    expect(turnsOf([500, 90, 505])).toEqual([80, 0, 80]); expect(Math.max(...turnsOf([0, 100, 200, 300, 400, 500, 600, 700, 800]))).toBe(400);
  });
});
