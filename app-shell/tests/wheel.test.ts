import { describe, expect, it } from 'vitest';
import { LAPS, START_YEAR, lapRow, recentre, startRow, ticks, valueOf, yearsBack } from '../web/src/wheel.js';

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

describe('the month and day wheels go round, so every column shows rows above and below its window', () => {
  it('a value starts in the middle lap, and any row reads back as its value', () => {
    expect(LAPS % 2).toBe(1);
    const r = lapRow(0, 12);
    expect(r).toBe(Math.floor(LAPS / 2) * 12);
    expect(r).toBeGreaterThanOrEqual(2); // two rows above January, as above any year
    expect(valueOf(r, 12)).toBe(0);
    expect(valueOf(r - 1, 12)).toBe(11); // above January is December
    expect(valueOf(lapRow(30, 31) + 1, 31)).toBe(0);
  });
  it('a wheel at rest outside the middle lap is put back on the same value in it', () => {
    expect(recentre(5, 12)).toBe(lapRow(5, 12));
    expect(recentre(12 * LAPS - 1, 12)).toBe(lapRow(11, 12));
  });
});
