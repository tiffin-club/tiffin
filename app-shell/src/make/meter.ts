import type { CSideEnv } from './capture.js';

/*
 * C-Side's box time, counted and capped (issue #546: the boxes ran 200 hours on 12-14, nearly all of that month's bill).
 * Every call to the box goes through here: its seconds, and the box's 20 s sleep after it (cside/src/index.ts), are
 * added to the day's `spend` row `cside:all`. Once the day holds CSIDE_DAY_SECONDS, a call throws without reaching the box,
 * and every caller already makes do without the box (no pictures, no look, no cover this tick). One count for the
 * house, not per person: the clock's covers have no person, and it is the house that pays.
 */
export interface MeterEnv extends CSideEnv { DB?: D1Database; CSIDE_DAY_SECONDS?: string }

export const METER_KEY = 'cside:all';
/** The box stays up this long after its last load (cside/src/index.ts sleepAfter), and that is paid for too. */
export const SLEEP_S = 20;

const day = (t: number): string => new Date(t).toISOString().slice(0, 10);

/** `env` with its C-Side counted and capped; as it was where no cap is set. */
export function metered<E extends MeterEnv>(env: E, now: () => number = Date.now): E {
  const perDay = Math.floor(Number(env.CSIDE_DAY_SECONDS));
  if (!env.CSIDE || !env.DB || !(perDay > 0)) return env;
  const box = env.CSIDE, db = env.DB;
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const t0 = now(), d = day(t0);
    const used = (await db.prepare('SELECT n FROM spend WHERE key = ? AND day = ?').bind(METER_KEY, d).first<{ n: number }>())?.n ?? 0;
    if (used >= perDay) {
      console.error(JSON.stringify({ level: 'warn', event: 'cside.limit', used, perDay }));
      throw new Error(`C-Side limit: ${used} of ${perDay} box seconds today`);
    }
    try { return await box.fetch(input, init); } finally {
      const s = Math.ceil((now() - t0) / 1000) + SLEEP_S;
      await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?) ON CONFLICT(key, day) DO UPDATE SET n = n + excluded.n').bind(METER_KEY, d, s).run().catch(() => undefined);
    }
  };
  return { ...env, CSIDE: { fetch } as unknown as Fetcher };
}
