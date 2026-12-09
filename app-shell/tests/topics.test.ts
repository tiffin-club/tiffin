import { describe, expect, it } from 'vitest';
import { wayOn } from '../web/src/topics.js';

// Owner 12-09: topics tapped, then the thumb went down and hit "Rather not say", which threw the taps away.
describe('the topics have one way on, so a choice is never thrown away', () => {
  it('nothing tapped: the one way on is "Rather not say", and it tells nothing', () => {
    expect(wayOn([])).toEqual({ label: 'Rather not say', topics: [] });
  });
  it('once a topic is tapped, the same place goes on with the taps, and "Rather not say" is gone', () => {
    expect(wayOn(['music', 'food'])).toEqual({ label: 'Continue', topics: ['music', 'food'] });
  });
});
