import type { CSideEnv } from './capture.js';

/*
 * C-Side's box time, counted and never capped: how long the boxes ran is written down, and no look waits for it or is
 * refused by it. Every call to the box goes through here. When it ends, its seconds and the box's 10 s sleep after it
 * (cside/src/index.ts) are added to the day's `spend` rows: the house's (`cside:all`), its use's (`cside:make`,
 * `cside:keep`, `cside:covers`, `cside:eyes`, `cside:preview`), for a person's own calls, theirs (`cside:by:<person>`), and
 * for a page an AI app sent, the app's (`cside:app:<name>`, forApp).
 * A call to the same box (x-box) while it is still awake from the call before is not charged a second sleep, only the gap.
 * A count that cannot be written is said in the log, and the call's answer stands.
 * What holds a caller that never stops: a person's looks a day (src/make/held.ts) and the pool's share (cside/src/pool.ts EACH).
 */
export interface MeterEnv extends CSideEnv { DB?: D1Database }

export const METER_KEY = 'cside:all';
/** The box stays up this long after its last load (cside/src/index.ts sleepAfter), and that is counted too. */
export const SLEEP_S = 10;

export type Use = 'make' | 'keep' | 'covers' | 'eyes' | 'preview';

/** The use a call is for, read from the box it names (x-box): the clock's covers, a keeping, an app's or Hermes's eyes, or a make. */
export function useOf(box: string): Use {
  if (box === 'covers') return 'covers';
  if (box.startsWith('make-')) return 'keep';
  if (box.startsWith('preview-')) return 'preview';
  if (/^(mcp|hermes|pub|publish)-/.test(box)) return 'eyes';
  return 'make';
}
/** The person whose call it is, where the box is named for one; none for the clock's covers. */
const personOf = (box: string): string | undefined => /^(?:mcp|hermes|pub|publish|preview)-(.+)$/.exec(box)?.[1];

/** `env` whose calls to the box are made for a page this AI app sent, or as it was where none did. */
export function forApp<E extends CSideEnv>(env: E, app: string | null | undefined): E {
  const box = env.CSIDE;
  if (!box || !app) return env;
  const fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set('x-app', encodeURIComponent(app.slice(0, 60)));
    return box.fetch(input, { ...init, headers });
  };
  return { ...env, CSIDE: { fetch } as unknown as Fetcher };
}

const day = (t: number): string => new Date(t).toISOString().slice(0, 10);

/** `env` with its C-Side counted. */
export function metered<E extends MeterEnv>(env: E, now: () => number = Date.now): E {
  if (!env.CSIDE || !env.DB) return env;
  const box = env.CSIDE, db = env.DB;
  // When each box this env called last finished: a call to the same box inside its sleep (an upload's other screens, after
  // the phone, src/make/critic.ts LookAsk) wakes nothing, so only the gap is added to the sleep already counted.
  const ended = new Map<string, number>();
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const t0 = now(), head = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)), named = head.get('x-box') ?? '', app = head.get('x-app');
    try { return await box.fetch(input, init); } finally {
      const was = named ? ended.get(named) : undefined, asleep = was === undefined ? SLEEP_S : Math.min(SLEEP_S, Math.max(0, Math.ceil((t0 - was) / 1000)));
      const s = Math.ceil((now() - t0) / 1000) + asleep, person = personOf(named);
      ended.set(named, now());
      try {
        await db.batch([METER_KEY, `cside:${useOf(named)}`, ...(person ? [`cside:by:${person}`] : []), ...(app ? [`cside:app:${decodeURIComponent(app)}`] : [])].map((key) =>
          db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?) ON CONFLICT(key, day) DO UPDATE SET n = n + excluded.n').bind(key, day(t0), s)));
      } catch (e) { console.error(JSON.stringify({ level: 'error', event: 'cside.meter_down', box: useOf(named), seconds: s, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })); }
    }
  };
  return { ...env, CSIDE: { fetch } as unknown as Fetcher };
}
