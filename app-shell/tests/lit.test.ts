import { describe, expect, it } from 'vitest';
import { lit } from '../web/src/lit.js';

const none = { signedIn: true, opened: true, asking: false, unread: false };

describe('the lit umbrella', () => {
  it('is dark when nothing waits in the talk', () => {
    expect(lit(none)).toBe(false);
    expect(lit({ ...none, opened: false })).toBe(false); // a signed-in person who never opened it: nothing was left for them
  });
  it('is lit by the curator’s question', () => expect(lit({ ...none, asking: true })).toBe(true));
  it('is lit by what Hermes wrote while the talk was closed', () => expect(lit({ ...none, unread: true })).toBe(true));
  it('is lit for a visitor who has not yet heard the first words', () => {
    expect(lit({ ...none, signedIn: false, opened: false })).toBe(true);
    expect(lit({ ...none, signedIn: false, opened: true })).toBe(false);
  });
});
