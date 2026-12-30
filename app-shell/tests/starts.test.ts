import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { moves, SETTLES_MS } from '../web/src/moving.js';
import { besideWhen, CALM_MS, HELD_MS, keepStart, onceCalm, startHere, startOf } from '../web/src/starts.js';

/* On an iPhone a work starts on the thread the hand is answered on, and one may hold it for seconds (12-30). What a start costs is timed, kept and told. */
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };

describe('when a work beside the screen starts, on a phone', () => {
  it('one that holds the thread long not at all, a short one as the app is still, one never timed once the hand has rested', () => {
    expect([besideWhen(HELD_MS + 1), besideWhen(HELD_MS), besideWhen(undefined)]).toEqual(['never', 'still', 'calm']);
  });
  it('goes by what this phone timed, at this version, before what tiffin was told', () => {
    const s = store(), p = { id: 'pg_a', changed: 5, start: 900 };
    expect([startHere(p, s), startOf(p, s), startOf({ id: 'pg_b' }, s)]).toEqual([undefined, 900, undefined]);
    keepStart(p, 40.4, s); expect([startHere(p, s), startOf(p, s)]).toEqual([40, 40]);
    expect(startOf({ ...p, changed: 6 }, s)).toBe(900);
    for (let i = 0; i < 400; i++) keepStart({ id: `pg_${i}` }, i, s);
    expect(startHere(p, s)).toBeUndefined(); expect(JSON.parse(s.getItem('tiffin.starts')!)).toHaveLength(300);
    expect(startOf(p, { getItem: () => 'broken', setItem: () => undefined })).toBe(900);
  });
});

describe('the hand has rested', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.advanceTimersByTime(9999); vi.useRealTimers(); });
  it('only once nothing moved for the whole of it, and not where it is called off', () => {
    let n = 0; onceCalm(() => n++); vi.advanceTimersByTime(CALM_MS - 10); moves(); vi.advanceTimersByTime(SETTLES_MS + CALM_MS - 10); expect(n).toBe(0);
    vi.advanceTimersByTime(20); expect(n).toBe(1); moves(); vi.advanceTimersByTime(99_999); expect(n).toBe(1);
    const off = onceCalm(() => n++); off(); moves(); vi.advanceTimersByTime(99_999); expect(n).toBe(1);
  });
});
