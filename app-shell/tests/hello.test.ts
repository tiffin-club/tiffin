import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BADGES, greetingOf } from '../web/src/hello.js';

/* Spec 12-11 (baseline 1): the greeting from what was read is asked into a talk with nothing kept, and its sources are drawn as marks, not emoji. */
describe('the greeting from what was read', () => {
  it('has a word and a drawn mark for every source the server names, and no emoji', () => {
    expect(Object.keys(BADGES).sort()).toEqual(['calendar', 'drive', 'gmail', 'hermes', 'tiffins']);
    for (const b of Object.values(BADGES)) expect(b.label).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('shows at most two paragraphs of a greeting, whatever the model wrote', () => {
    expect(greetingOf('One.\n\nTwo.\n\nThree.')).toEqual(['One.', 'Two.']);
    expect(greetingOf('Only one.')).toEqual(['Only one.']);
  });
});

/*
 * Owner 12-11: a talk kept is never covered by a greeting. The app speaks first only into a talk with nothing kept, and every
 * way back to the home reads the kept talk again; no daily greeting, no home line that lists tiffins.
 */
