import { describe, expect, it } from 'vitest';
import { isNews, lineOf, sawUsed, seenOf, shelfOf } from '../web/src/strip.js';

/*
 * Owner 2026-12-19: the home is one strip, Mine above with its cards big, the Lounge below as a shelf, and Focus goes along
 * it in the same order. Mine says by shape that someone played the person's page since they last opened it.
 */
describe('the strip', () => {
  it('is Mine then the Lounge, a kept page once, in Mine', () => {
    const mine = [{ id: 'pg_a' }, { id: 'pg_kept' }], lounge = [{ id: 'pg_new' }, { id: 'pg_kept' }, { id: 'first' }];
    expect(lineOf(mine, lounge).map((p) => p.id)).toEqual(['pg_a', 'pg_kept', 'pg_new', 'first']);
    expect(shelfOf(mine, 'pg_kept')).toBe('mine');
    expect(shelfOf(mine, 'pg_new')).toBe('lounge');
  });

  it('lights a card played since it was last opened here, and nothing played before this device first looked', () => {
    const seen = seenOf(null, 1000);
    expect(seen).toEqual({ _: 1000 });
    expect(isNews({ id: 'pg_a', used: 900 }, seen)).toBe(false);
    expect(isNews({ id: 'pg_a' }, seen)).toBe(false);
    expect(isNews({ id: 'pg_a', used: 1200 }, seen)).toBe(true);
    const after = sawUsed(seen, { id: 'pg_a', used: 1200 });
    expect(isNews({ id: 'pg_a', used: 1200 }, after)).toBe(false);
    expect(isNews({ id: 'pg_a', used: 1300 }, after)).toBe(true);
  });

  it('keeps what this device saw, and begins again from something kept badly', () => {
    expect(seenOf(JSON.stringify({ _: 5, pg_a: 9 }), 1000)).toEqual({ _: 5, pg_a: 9 });
    expect(seenOf('{', 1000)).toEqual({ _: 1000 });
    expect(seenOf('{"pg_a":1}', 1000)).toEqual({ _: 1000 });
  });
});
