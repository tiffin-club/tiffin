import { describe, expect, it } from 'vitest';
import { inkOn } from '../web/src/badge.js';
import { clockOf, wavesOf, WAVES } from '../web/src/row.js';
import { groundOf, vividOf } from '../web/src/vivid.js';

/* The colour that comes up under what is said to a work, and the row that is drawn while it is heard (web/src/vivid.ts, row.ts). */
const px = (...of: [n: number, r: number, g: number, b: number][]): number[] => of.flatMap(([n, r, g, b]) => Array.from({ length: n }, () => [r, g, b, 255]).flat());
const lum = (hex: string): number => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }) as [number, number, number]; return .2126 * r + .7152 * g + .0722 * b; };

describe('the colour a work is remembered by', () => {
  it('is the clearest of its picture, not the ground most of it stands on', () => {
    expect(vividOf(px([800, 16, 16, 18], [160, 242, 178, 74], [60, 90, 96, 110]))).toBe('#f2b24a');
  });
  it('a speck of a stronger one does not take it, and a grey picture has none', () => {
    expect(vividOf(px([600, 200, 90, 60], [6, 255, 0, 0]))).toBe('#c85a3c');
    expect(vividOf(px([900, 40, 40, 44], [100, 240, 240, 236]))).toBeNull();
  });
  it('words stand on it 7 to 1, whatever it is', () => {
    for (const hex of ['#f2b24a', '#2a7a86', '#d8553a', '#7a2f5c', '#808080', '#111111', '#ffffff', '#3b6cf6']) {
      const on = groundOf(hex), a = lum(on), b = inkOn(on) === '#fff' ? 1 : lum('#1c1c1e');
      expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), hex).toBeGreaterThanOrEqual(6.9);
    }
  });
});

describe('what is heard, drawn', () => {
  it('a dot for each it has not heard, the newest at the right, and never higher than the row', () => {
    const at = (l: number[]): number[] => [...wavesOf(l).matchAll(/v([\d.]+)/g)].map((m) => Number(m[1]));
    expect(at([])).toEqual(Array(WAVES).fill(.01));
    const some = at([0, .5, 4]);
    expect(some).toHaveLength(WAVES); expect(some.slice(0, -2).every((h) => h < 1)).toBe(true);
    expect(some.at(-2)).toBeGreaterThan(4); expect(some.at(-1)).toBe(24);
  });
  it('and how long, in minutes and seconds', () => { expect([0, 20_400, 61_000].map(clockOf)).toEqual(['0:00', '0:20', '1:01']); });
});
