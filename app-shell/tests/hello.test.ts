import { describe, expect, it } from 'vitest';
import { BADGES, greetingOf, helloDue } from '../web/src/hello.js';

/* Spec 12-11 (baseline 1): the greeting from what was read is asked once a day, and its sources are drawn as marks, not emoji. */
describe('the greeting from what was read', () => {
  it('is asked once a day for one person, again the next day or for another person', () => {
    const at = new Date('2026-12-11T08:00:00');
    expect(helloDue(null, 'a@x', at)).toBe(true);
    expect(helloDue('a@x|2026-12-11', 'a@x', at)).toBe(false);
    expect(helloDue('a@x|2026-12-10', 'a@x', at)).toBe(true);
    expect(helloDue('a@x|2026-12-11', 'b@x', at)).toBe(true);
  });
  it('has a word and a drawn mark for every source the server names, and no emoji', () => {
    expect(Object.keys(BADGES).sort()).toEqual(['calendar', 'drive', 'gmail', 'hermes', 'tiffins']);
    for (const b of Object.values(BADGES)) expect(b.label).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('shows at most two paragraphs of a greeting, whatever the model wrote', () => {
    expect(greetingOf('One.\n\nTwo.\n\nThree.')).toEqual(['One.', 'Two.']);
    expect(greetingOf('Only one.')).toEqual(['Only one.']);
  });
});
