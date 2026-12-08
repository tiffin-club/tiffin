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
    run: async () => { raw.prepare(sql).run(...args); return { success: true }; },
    now: () => raw.prepare(sql).run(...args),
  });
  const db = { prepare: (sql: string) => stmt(sql), batch: async (ss: ReturnType<typeof stmt>[]) => ss.map((s) => s.now()) };
  return { db: db as unknown as D1Database, raw };
}
