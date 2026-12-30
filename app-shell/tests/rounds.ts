import { expect } from 'vitest';

/** `db`, counting how many times it was waited for one after another: what is asked together is one round. */
export const counted = (db: D1Database) => {
  let rounds = 0, open: Promise<void> | null = null;
  const turn = (): Promise<void> => open ??= new Promise((r) => { setTimeout(() => { rounds++; open = null; r(); }, 8); });
  const slow = (x: object): object => new Proxy(x, { get: (t, k) => {
    const f = (t as Record<PropertyKey, unknown>)[k];
    if (typeof f !== 'function') return f;
    if (k === 'prepare' || k === 'bind') return (...a: unknown[]) => slow(f.apply(t, a) as object);
    return async (...a: unknown[]) => { await turn(); return f.apply(t, a); };
  } });
  return { db: slow(db) as D1Database, of: async (work: () => Promise<Response>) => { rounds = 0; const r = await work(); expect(r.status).toBe(200); return rounds; } };
};
