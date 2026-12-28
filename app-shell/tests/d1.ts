import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/** D1 for tests: SQLite in memory with tiffin's migrations, behind the few D1 calls the worker makes. */
export function d1(): { db: D1Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  const dir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) raw.exec(readFileSync(new URL(f, dir), 'utf8'));
  type Arg = string | number | null;
  const stmt = (sql: string, args: Arg[] = []) => ({
    bind: (...a: Arg[]) => stmt(sql, a),
    first: async <T>() => (raw.prepare(sql).get(...args) as T | undefined) ?? null,
    all: async <T>() => ({ results: raw.prepare(sql).all(...args) as T[] }),
    run: async () => { const r = raw.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    // As D1 answers a statement in a batch: its rows (RETURNING) and what it changed.
    now: () => { const results = raw.prepare(sql).all(...args); return { success: true, results, meta: { changes: (raw.prepare('SELECT changes() AS n').get() as { n: number }).n } }; },
  });
  const db = { prepare: (sql: string) => stmt(sql), batch: async (ss: ReturnType<typeof stmt>[]) => { raw.exec('BEGIN'); try { const out = ss.map((s) => s.now()); raw.exec('COMMIT'); return out; } catch (e) { raw.exec('ROLLBACK'); throw e; } } };
  return { db: db as unknown as D1Database, raw };
}
