import { describe, expect, it } from 'vitest';
import { arrivalOf } from '../web/src/hermes.js';

describe('a Hermes just approved', () => {
  it('is here only once its gateway asks for words (a live seat)', () => {
    expect(arrivalOf({ seats: [{ name: 'e0a4ed90819d', live: true }] }, 'e0a4ed90819d')).toBe('live');
  });
  it('a seat with its token but no gateway asking is asleep: it needs a restart, not "is here"', () => {
    expect(arrivalOf({ seats: [{ name: 'e0a4ed90819d', live: false }] }, 'e0a4ed90819d')).toBe('asleep');
  });
  it('no seat for it, or another machine’s, is none', () => {
    expect(arrivalOf({ seats: [{ name: 'other', live: true }] }, 'e0a4ed90819d')).toBe('none');
    expect(arrivalOf(null, 'e0a4ed90819d')).toBe('none');
  });
});

// Owner 12-10 (staging, Hermes): a page took 30 to 110 s with an empty bubble,.
describe('Hermes at work', () => {
  it('names what it is doing in a few words, and nothing for a step it does not know', async () => {
    const { doingOf } = await import('../web/src/hermes.js');
    expect(doingOf('look')).toBe('Finding pictures');
    expect(doingOf('write')).toBe('Building the page');
    expect(doingOf('guide')).toBe('Planning the page');
    for (const odd of [null, undefined, '', 'toString', '__proto__', 7]) expect(doingOf(odd)).toBeNull();
  });
});
