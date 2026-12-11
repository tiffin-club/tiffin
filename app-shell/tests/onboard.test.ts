import { describe, expect, it } from 'vitest';
import { bornSaid } from '../web/src/onboard.js';

describe('the first talk after Google', () => {
  it('the birth date answered stays in the talk as the person’s own words', () => {
    expect(bornSaid({ year: 1990 })).toBe('1990');
    expect(bornSaid({ year: 1990, month: 3, day: 4 })).toBe('Mar 4, 1990');
  });
});

/*
 * Owner 12-11: the home line said "I’m keeping X for you" and he dislikes that way of speaking in the talk. It names what is
 * on the tiffin and says nothing of what the agent is doing.
 */
describe('the home line of the talk', () => {
  it('names the tiffins without "I’m keeping", and leaves a new person with what to bring', async () => {
    const { homeLine } = await import('../web/src/onboard.js');
    expect(homeLine(['Lisbon', 'Arsenal', 'AI chips', 'Wine'])).toBe('On your board: Lisbon, Arsenal and AI chips.');
    expect(homeLine(['Lisbon'])).toBe('On your board: Lisbon.');
    expect(homeLine([])).toBe('Tell me what you keep checking, and I’ll bring you pages on it.');
    for (const s of [homeLine(['Lisbon', 'Arsenal']), homeLine([])]) expect(s).not.toMatch(/keeping|i keep it/i);
  });
});
