import { describe, expect, it } from 'vitest';
import { bornSaid } from '../web/src/onboard.js';

describe('the first talk after Google', () => {
  it('the birth date answered stays in the talk as the person’s own words', () => {
    expect(bornSaid({ year: 1990 })).toBe('1990');
    expect(bornSaid({ year: 1990, month: 3, day: 4 })).toBe('Mar 4, 1990');
  });
});
