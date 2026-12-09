import { describe, expect, it } from 'vitest';
import { nextKeep, upkeepOf, KEEPER, type Upkeep } from '../src/track/upkeep.js';

const H = 3600_000;

describe('the upkeep contract: how a tiffin is kept, the same for every agent that keeps it', () => {
  it('is agreed in one shape: how it grows, what to watch, what was said; tiffin\'s own agent keeps it', () => {
    expect(upkeepOf({ grows: 'one', watch: ['lake thaw', ' trail closures '], note: 'Quiet lakes first.' }))
      .toEqual({ keeper: KEEPER, grows: 'one', watch: ['lake thaw', 'trail closures'], note: 'Quiet lakes first.', sources: [] });
    expect(KEEPER).toBe('tiffin');
    // An agent cannot hand the keeping to someone else: tiffin keeps every tiffin on its cadence (owner 12-09).
    expect(upkeepOf({ grows: 'catalog', watch: ['new mohair'], note: 'A page per new yarn.', keeper: 'claude' })).toMatchObject({ keeper: 'tiffin' });
  });

  it('names the sources the keeper reads each time, https only, five at most', () => {
    expect(upkeepOf({ grows: 'one', watch: ['score'], note: 'n', sources: ['https://www.fcseoul.com/fixtures', ' https://example.com/feed '] }))
      .toMatchObject({ sources: ['https://www.fcseoul.com/fixtures', 'https://example.com/feed'] });
    expect(upkeepOf({ grows: 'one', watch: ['score'], note: 'n' })).toMatchObject({ sources: [] });
    for (const sources of [['http://x.example/'], ['https://10.0.0.1/'], 'https://x.example/', Array(6).fill('https://x.example/')]) {
      expect(upkeepOf({ grows: 'one', watch: ['score'], note: 'n', sources })).toEqual({ error: 'BAD_UPKEEP' });
    }
  });

  it('refuses an upkeep the next agent could not follow', () => {
    for (const bad of [
      null, 'keep it up', {},
      { grows: 'sometimes', watch: ['x'], note: 'n' },
      { grows: 'one', watch: [], note: 'n' },
      { grows: 'one', watch: ['a', 'b', 'c', 'd', 'e', 'f'], note: 'n' },
      { grows: 'one', watch: ['x'.repeat(81)], note: 'n' },
      { grows: 'one', watch: ['x'], note: '' },
      { grows: 'one', watch: ['x'], note: 'n'.repeat(1001) },
    ]) expect(upkeepOf(bad)).toEqual({ error: 'BAD_UPKEEP' });
  });

  it('says when tiffin keeps it next: a cadence after it was last kept, by whoever kept it; never before it is agreed', () => {
    const agreed = upkeepOf({ grows: 'both', watch: ['score'], note: 'n' }) as Upkeep;
    expect(nextKeep({ upkeep: agreed, cadence: 'daily', keptAt: 1000 * H })).toBe(1024 * H);
    expect(nextKeep({ upkeep: agreed, cadence: 'weekly', keptAt: 1000 * H })).toBe(1168 * H);
    // Never kept yet: it is due now.
    expect(nextKeep({ upkeep: agreed, cadence: 'daily', keptAt: null }, 5 * H)).toBe(5 * H);
    // Not agreed: tiffin asks first, it does not keep.
    expect(nextKeep({ upkeep: null, cadence: 'daily', keptAt: 1000 * H })).toBeNull();
  });
});
