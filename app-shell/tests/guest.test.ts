import { describe, expect, it } from 'vitest';
import { cameTo, doorOn, firstOf, heartsKept, keepHearts, keepLine, lineFor, lineKept, madeHere, beginsOf, othersOf, shut, underWay, type Carried } from '../web/src/guest.js';
import { talkAt } from '../web/src/talkplace.js';

/* What somebody with no account said, on its way through an AI of theirs and back (web/src/guest.ts). */
const one = (o: Partial<Carried> = {}): Carried => ({ ask: 'a1', page: 'pg_was', as: 'pg_was', words: 'Stars', at: 1, app: null, state: 'out', until: 9, made: null, ...o });
const store = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };

describe('a visitor\'s words', () => {
  it('stand on the work they were said to while they wait, are out of time or are with an AI, and on no other', () => {
    for (const state of ['out', 'expired', 'taken'] as const) { expect(underWay([one({ state })], 'pg_was')?.ask).toBe('a1'); expect(underWay([one({ state })], 'pg_other')).toBeNull(); }
    for (const state of ['made', 'stopped', 'failed'] as const) expect(underWay([one({ state })], 'pg_was')).toBeNull();
  });
  it('are the last ones: what was said before them is over', () => {
    const made = { page: 'pg_new', kept: false, v: 2 };
    expect(underWay([one({ ask: 'a2' }), one({ state: 'made', made })], 'pg_was')?.ask).toBe('a2');
    expect(cameTo([one({ ask: 'a2' }), one({ state: 'made', made })], 'pg_was')).toBeNull();
    expect(cameTo([one({ state: 'made', made })], 'pg_was')?.made).toEqual(made);
  });
  it('come to a work that is theirs to change only here and only until it is kept', () => {
    const made = { page: 'pg_new', kept: false, v: 1 };
    expect(madeHere([one({ state: 'made', made })], 'pg_new')).toBe(true); expect(madeHere([one({ state: 'made', made })], 'pg_was')).toBe(false);
    expect(madeHere([one({ state: 'made', made: { ...made, kept: true } })], 'pg_new')).toBe(false); expect(cameTo([one({ state: 'made', made: { ...made, kept: true } })], 'pg_was')).toBeNull();
  });
});
describe('the line', () => {
  it('is the same one for as long as it lives, and never another ask\'s', () => {
    const s = store(), l = { ask: 'a1', line: 'Mine\n/c/X', until: 100 }; expect(lineKept(s)).toBeNull(); keepLine(s, l); expect(lineKept(s)).toEqual(l);
    expect(lineFor(l, 'a1', 99)).toBe(l); expect(lineFor(l, 'a1', 100)).toBeNull(); expect(lineFor(l, 'a2', 1)).toBeNull(); keepLine(s, null); expect(lineKept(s)).toBeNull();
    s.setItem('tiffin.carry', '{"ask":1}'); expect(lineKept(s)).toBeNull();
  });
  it('shows the person their own words, and leaves what is for the AI under them', () => { expect(firstOf('I was watching "A" on tiffin. What I would change: B\nMake me that version. https://x/c/Y')).toBe('I was watching "A" on tiffin. What I would change: B'); });
});
it('keeps what they would say too in this browser, and nothing that is not a name', () => { const s = store(); expect(heartsKept(s)).toEqual([]); keepHearts(s, ['a', 'b']); expect(heartsKept(s)).toEqual(['a', 'b']); keepHearts(s, []); expect(s.getItem('tiffin.hearts')).toBeNull(); s.setItem('tiffin.hearts', '[1,"c"]'); expect(heartsKept(s)).toEqual(['c']); s.setItem('tiffin.hearts', '{'); expect(heartsKept(s)).toEqual([]); });
describe('a work opened by its link', () => {
  it('has the way to say something after two touches and a rest, and only a mark of it once it has stood', () => {
    let d = doorOn(doorOn(shut, 'touch'), 'rest'); expect(d.is).toBe('none'); d = doorOn(doorOn(d, 'touch'), 'rest'); expect(d.is).toBe('up');
    expect(doorOn(d, 'touch').is).toBe('small'); expect(doorOn(doorOn(d, 'touch'), 'rest').is).toBe('up');
    d = doorOn(d, 'stayed'); expect(d.is).toBe('small'); expect(doorOn(doorOn(d, 'touch'), 'rest').is).toBe('small');
  });
  it('has the two most liked beside theirs, and none they reported', () => { const c = (id: string, likes: number, at: number, reported = false) => ({ id, name: id, picture: '', text: id, likes, at, reported }); expect(othersOf([c('a', 1, 1), c('b', 0, 2), c('c', 0, 3), c('d', 9, 1, true)]).map((x) => x.id)).toEqual(['a', 'c']); });
});
it('what other people said of a work is somewhere to begin: never their own words, and only where there is room', () => {
  const c = (id: string, likes: number, mine = false) => ({ id, name: id, picture: '', text: id, likes, at: 1, mine });
  expect(beginsOf([c('own', 9, true), c('a', 1), c('b', 2)], 3).map((x) => x.id)).toEqual(['b', 'a']);
  expect(beginsOf([c('a', 1), c('b', 2)], 1).map((x) => x.id)).toEqual(['b']);
  expect(beginsOf([c('a', 1)], 0)).toEqual([]);
  expect(beginsOf([], 3)).toEqual([]);
});
it('in a wide window has a column of its own, and the work the rest', () => { const z = talkAt(1440, 900, { mode: 'yours', room: false, full: true, keys: 0, rows: 3 }); expect([z.x, z.w, z.across]).toEqual([1003, 389, true]); expect(z.ground[1]).toBeLessThan(z.x / 1440); });
it('with what they said over it, the colour is whole under the words and leaves the work the rest', () => {
  const z = talkAt(390, 844, { mode: 'yours', room: false, full: true, keys: 0 }); expect(z.tall).toBe(64); expect(z.ground[0]).toBeGreaterThan(.45); expect(z.ground[1]).toBeLessThan(.84);
});
