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

  it('names the sources the keeper reads each time, by the source rules; an address alone is a page', () => {
    expect(upkeepOf({ grows: 'one', watch: ['score'], note: 'n', sources: ['https://www.fcseoul.com/fixtures', { kind: 'feed', url: ' https://example.com/feed ', gives: ['new results'] }] }))
      .toMatchObject({ sources: [{ kind: 'feed', url: 'https://example.com/feed', gives: ['new results'] }, { kind: 'page', url: 'https://www.fcseoul.com/fixtures', gives: ['its words'] }] });
    expect(upkeepOf({ grows: 'one', watch: ['score'], note: 'n' })).toMatchObject({ sources: [] });
    for (const sources of [['http://x.example/'], ['https://10.0.0.1/'], 'https://x.example/', Array.from({ length: 6 }, (_, i) => `https://x${i}.example/`)]) {
      expect(upkeepOf({ grows: 'one', watch: ['score'], note: 'n', sources })).toMatchObject({ error: 'BAD_UPKEEP' });
    }
  });

  it('is the minimum: a character adds its own contract on top, and its sources must be enough to keep it', () => {
    const feed = { kind: 'feed', url: 'https://semi.example/rss', gives: ['fab news'] };
    expect(upkeepOf({ grows: 'one', watch: ['fabs'], note: 'n', sources: [feed], character: 'tracking' })).toMatchObject({ character: 'tracking' });
    expect(upkeepOf({ grows: 'one', watch: ['fabs'], note: 'n', sources: ['https://semi.example/news'], character: 'tracking' }))
      .toEqual({ error: 'BAD_UPKEEP', why: 'a tracking tiffin is kept from at least one feed or api or mcp source' });
    expect(upkeepOf({ grows: 'one', watch: ['x'], note: 'n', character: 'gossip' })).toMatchObject({ error: 'BAD_UPKEEP' });
    expect(upkeepOf({ grows: 'one', watch: ['x'], note: 'n' })).not.toHaveProperty('character');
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
    ]) expect(upkeepOf(bad)).toMatchObject({ error: 'BAD_UPKEEP' });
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
