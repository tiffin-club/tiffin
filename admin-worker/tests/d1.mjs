import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

/** D1 for tests: SQLite in memory with tiffin's own migrations, behind the few D1 calls admin-worker makes. */
export function d1() {
  const raw = new DatabaseSync(':memory:');
  const dir = fileURLToPath(new URL('../../app-shell/migrations/', import.meta.url));
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) raw.exec(readFileSync(dir + f, 'utf8'));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => raw.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: raw.prepare(sql).all(...args) }),
    run: async () => {
      const r = raw.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(r.changes) } };
    },
    now: () => {
      const results = raw.prepare(sql).all(...args);
      const changes = Number(raw.prepare('SELECT changes() AS n').get().n);
      return { success: true, results, meta: { changes } };
    },
  });
  const db = {
    prepare: (sql) => stmt(sql),
    batch: async (ss) => {
      raw.exec('BEGIN');
      try {
        const out = ss.map((s) => s.now());
        raw.exec('COMMIT');
        return out;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { db, raw };
}
