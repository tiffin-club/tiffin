import { describe, expect, it } from 'vitest';
import { d1 } from './d1.js';
import { started, startMs, START_MOST } from '../src/page/starts.js';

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
