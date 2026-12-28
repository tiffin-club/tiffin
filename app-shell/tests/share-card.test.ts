import { describe, expect, it } from 'vitest';
import { fitted } from '../web/src/ShareSheet.js';

describe('the card a work is shared as', () => {
  const wide = (t: string): number => [...t].length * 10;
  it('says a name that fits as it is', () => expect(fitted('LISÉRANE', 80, wide)).toBe('LISÉRANE'));
  it('ends a long one with an ellipsis, inside the room there is and never in half a letter', () => {
    const said = fitted('밤을 걷는 정원 🌙 a garden walked at night', 90, wide);
    expect(said).toBe('밤을 걷는 정원…'); expect(wide(said)).toBeLessThanOrEqual(90);
  });
});
