import { describe, expect, it } from 'vitest';
import { arrivalOf } from '../web/src/hermes.js';

describe('a Hermes just approved', () => {
  it('is here only once its gateway asks for words (a live seat)', () => {
    expect(arrivalOf({ seats: [{ name: 'e0a4ed90819d', live: true, working: false }] }, 'e0a4ed90819d')).toBe('live');
  });
  it('a seat with its token but no gateway asking is asleep: it needs a restart, not "is here"', () => {
    expect(arrivalOf({ seats: [{ name: 'e0a4ed90819d', live: false, working: false }] }, 'e0a4ed90819d')).toBe('asleep');
  });
  it('no seat for it, or another machine’s, is none', () => {
    expect(arrivalOf({ seats: [{ name: 'other', live: true, working: false }] }, 'e0a4ed90819d')).toBe('none');
    expect(arrivalOf(null, 'e0a4ed90819d')).toBe('none');
  });
});
