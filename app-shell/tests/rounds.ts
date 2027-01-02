import { expect } from 'vitest';

/** `db`, and the files beside it, counting how many times they were waited for one after another: what is asked together is one round. */
export const counted = (db: D1Database, r2?: R2Bucket) => {
  let rounds = 0, open: Promise<void> | null = null;
  const turn = (): Promise<void> => open ??= new Promise((r) => { setTimeout(() => { rounds++; open = null; r(); }, 8); });
  const real = new WeakMap<object, object>();
  const slow = (x: object): object => { const p = seen(x); real.set(p, x); return p; };
  const seen = (x: object): object => new Proxy(x, { get: (t, k) => {
    const f = (t as Record<PropertyKey, unknown>)[k];
    if (typeof f !== 'function') return f;
    if (k === 'prepare' || k === 'bind') return (...a: unknown[]) => slow(f.apply(t, a) as object);
    // A batch is one round, of the statements themselves.
    return async (...a: unknown[]) => { await turn(); return f.apply(t, k === 'batch' ? [(a[0] as object[]).map((s) => real.get(s) ?? s)] : a); };
  } });
  return { db: slow(db) as D1Database, r2: r2 && slow(r2) as R2Bucket, of: async (work: () => Promise<Response>) => { rounds = 0; const r = await work(); expect(r.status).toBe(200); return rounds; } };
};
