import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { d1 } from './d1.js';
import { moves, SETTLES_MS } from '../web/src/moving.js';
import { besideWhen, CALM_MS, HELD_MS, keepStart, onceCalm, startHere, startOf } from '../web/src/starts.js';
import { started, startMs, START_MOST } from '../src/page/starts.js';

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

describe('what tiffin is told of a start', () => {
  it('is a time, and moves what was told before by a quarter', async () => {
    expect([startMs('120'), startMs('9999999'), startMs('999999'), startMs('-3'), startMs('x'), startMs(null)]).toEqual([120, null, START_MOST, null, null, null]);
    const { db, raw } = d1(); raw.exec('PRAGMA foreign_keys = OFF');
    const cols = (raw.prepare("SELECT name, type, \"notnull\" AS must, dflt_value AS or_ FROM pragma_table_info('pages')").all() as { name: string; type: string; must: number; or_: string | null }[]).filter((c) => c.must && c.or_ === null && c.name !== 'id');
    raw.prepare(`INSERT INTO pages (id${cols.map((c) => ', ' + c.name).join('')}) VALUES ('pg_a'${cols.map((c) => (c.type === 'INTEGER' ? ', 1' : ", 'x'")).join('')})`).run();
    const is = () => (raw.prepare("SELECT start_ms FROM pages WHERE id = 'pg_a'").get() as { start_ms: number | null }).start_ms;
    expect(is()).toBeNull(); await started(db, 'pg_a', 1000); expect(is()).toBe(1000); await started(db, 'pg_a', 200); expect(is()).toBe(800);
  });
});
