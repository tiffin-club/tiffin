import { describe, expect, it } from 'vitest';
import { START_YEAR, startRow, ticks, yearsBack } from '../web/src/wheel.js';

describe('the birth-date wheels', () => {
  it('years roll back from this year, and the year wheel comes to rest on 2000', () => {
    const ys = yearsBack(2026);
    expect(ys[0]).toBe('2026');
    expect(ys).toHaveLength(101);
    expect(ys[startRow(ys, START_YEAR)]).toBe('2000');
    expect(startRow(['2026', '2025'], 2000)).toBe(0); // a year off the list starts at the top
  });
  it('a roll clicks once for every row it passes, either way, and not between rows', () => {
    expect(ticks(0, 10, 44)).toBe(0);
    expect(ticks(0, 22, 44)).toBe(1); // past the half-row line, the next row has the window
    expect(ticks(30, 200, 44)).toBe(4);
    expect(ticks(200, 30, 44)).toBe(4);
    expect(ticks(88, 88, 44)).toBe(0);
  });
});
