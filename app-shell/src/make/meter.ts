import type { CSideEnv } from './capture.js';

/*
 * C-Side's box time, counted and capped (issue #546: the boxes ran 200 hours on 12-14, nearly all of that month's bill).
 * Every call to the box goes through here. Before it reaches the box, a call holds the longest it may run (the box's
 * LOAD_MS, cside/src/pool.ts) and the box's 10 s sleep after it (cside/src/index.ts), on two of the day's `spend` rows:
 * its use's (`cside:make`, `cside:keep`, `cside:covers`, `cside:loops`, `cside:eyes`, `cside:preview`) and the house's (`cside:all`). A hold that would
 * take either past its cap is refused, and the call throws without reaching the box; every caller already makes do
 * without the box (no pictures, no look, no cover this tick). When the call ends, what it did not use is given back.
 * A call to the same box (x-box) while it is still awake from the call before is not charged a second sleep, only the gap.
 *
 * The safety net (owner 12-15, "C side 안전망"): a count that cannot be written stops the call (no box on credit); calls
 * at once cannot all read the same seconds left, since each hold is one write that checks the cap; and each use has its
 * share of the day, so the covers' clock cannot spend the day the making needs. One count for the house, not per person:
 * the clock's covers have no person, and it is the house that pays.
 */
export interface MeterEnv extends CSideEnv { DB?: D1Database; CSIDE_DAY_SECONDS?: string }

export const METER_KEY = 'cside:all';
/** The box stays up this long after its last load (cside/src/index.ts sleepAfter), and that is paid for too. */
export const SLEEP_S = 10;
/** The longest the box lets one request run (cside/src/pool.ts LOAD_MS), and its sleep: what a call holds before it starts. */
export const BOX_HOLD_S = 130 + SLEEP_S;

export type Use = 'make' | 'keep' | 'covers' | 'loops' | 'eyes' | 'preview';
/**
 * Each use's most of the day. Making a page (its pictures, references and looks) may take the whole day; the others
 * together leave it at least an eighth. Since the upload pivot an upload's look (eyes) is most of the work: on an
 * 18000 s day it has 10800 s, about a hundred looks (owner 12-21, "화면 점검은 리밋을 지금 좀 뚫어서"). The covers' clock
 * has 3600 s, room to shoot every page in Mine with no picture in a day (owner 12-21, "예산 늘려가지고 바로 하라고");
 * on 1080 s the shots that timed out spent it by early morning and a person's own pages went a week with none.
 * Moving covers (src/page/loop.ts) have 900 s, about thirty pages, out of the keeping's share, which nothing has spent
 * since upkeep went on hold: beside the covers' clock, not after it, and never out of the looks uploads wait on.
 * A preview an agent asks for before it publishes (src/page/preview.ts) has a share of its own, so agents looking again
 * and again never spend the looks that uploads wait on: 2160 s, the part of the day the three above leave, which it and
 * the making draw on together. An agent with a browser of its own plays its page there (owner 12-22), and spends none.
 */
export const SHARES: Readonly<Record<Use, number>> = { make: 1, keep: 0.03, covers: 0.2, loops: 0.05, eyes: 0.6, preview: 0.12 };
const USES = Object.keys(SHARES) as Use[];

/** The use a call is for, read from the box it names (x-box): the clock's covers, a keeping, an app's or Hermes's eyes, or a make. */
export function useOf(box: string): Use {
  if (box === 'covers' || box === 'loops') return box;
  if (box.startsWith('make-')) return 'keep';
  if (box.startsWith('preview-')) return 'preview';
  if (/^(mcp|hermes|pub|publish)-/.test(box)) return 'eyes';
  return 'make';
}

const day = (t: number): string => new Date(t).toISOString().slice(0, 10);
const why = (e: unknown): string => (e instanceof Error ? e.message.slice(0, 200) : 'unknown');
/** One JSON line a log alert can match on its event: cside.limit, cside.meter_down, cside.meter_settle. */
const say = (event: string, o: Record<string, unknown>): void => console.error(JSON.stringify({ level: event === 'cside.limit' ? 'warn' : 'error', event, ...o }));

/** Adds `s` to the day's row `key` only where the row stays at or under `cap`: true when it was added. One write, so calls at once cannot pass together. */
async function hold(db: D1Database, key: string, d: string, s: number, cap: number): Promise<boolean> {
  const r = await db.prepare(`INSERT INTO spend (key, day, n) SELECT ?, ?, ? WHERE ? <= ?
    ON CONFLICT(key, day) DO UPDATE SET n = n + excluded.n WHERE spend.n + excluded.n <= ? RETURNING n`).bind(key, d, s, s, cap, cap).first<{ n: number }>();
  return !!r;
}
const add = async (db: D1Database, key: string, d: string, s: number): Promise<unknown> =>
  db.prepare('UPDATE spend SET n = MAX(0, n + ?) WHERE key = ? AND day = ?').bind(s, key, d).run();

async function counts(db: D1Database, d: string, keys: readonly string[]): Promise<(k: string) => number> {
  const rows = (await db.prepare(`SELECT key, n FROM spend WHERE day = ? AND key IN (${keys.map(() => '?').join(', ')})`).bind(d, ...keys).all<{ key: string; n: number }>()).results ?? [];
  return (k) => rows.find((r) => r.key === k)?.n ?? 0;
}

/** `env` with its C-Side counted and capped; as it was where no cap is set. */
export function metered<E extends MeterEnv>(env: E, now: () => number = Date.now): E {
  const perDay = Math.floor(Number(env.CSIDE_DAY_SECONDS));
  if (!env.CSIDE || !env.DB || !(perDay > 0)) return env;
  const box = env.CSIDE, db = env.DB;
  // When each box this env called last finished: a call to the same box inside its sleep (an upload's other screens, after
  // the phone, src/make/critic.ts LookAsk) wakes nothing, so the sleep charged to the call before is cut to the gap.
  const ended = new Map<string, number>();
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const t0 = now(), d = day(t0);
    const named = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).get('x-box') ?? '';
    const use = useOf(named), mine = `cside:${use}`, myCap = Math.floor(perDay * SHARES[use]);
    let ours = false, house = false;
    try {
      ours = await hold(db, mine, d, BOX_HOLD_S, myCap);
      house = ours && await hold(db, METER_KEY, d, BOX_HOLD_S, perDay);
      if (ours && !house) await add(db, mine, d, -BOX_HOLD_S);
    } catch (e) {
      say('cside.meter_down', { use, message: why(e) });
      throw new Error('C-Side meter down: the call is not made uncounted');
    }
    if (!ours || !house) {
      const at = await counts(db, d, [mine, METER_KEY]).catch(() => () => NaN);
      const [what, n, cap] = ours ? ['house', at(METER_KEY), perDay] : [use, at(mine), myCap];
      say('cside.limit', { use, over: what, used: n, cap, perDay });
      throw new Error(`C-Side limit: ${what} ${n} of ${cap} box seconds today`);
    }
    const was = ended.get(named), gap = was === undefined ? Infinity : Math.ceil((t0 - was) / 1000);
    if (named && gap < SLEEP_S) await Promise.all([add(db, mine, d, gap - SLEEP_S), add(db, METER_KEY, d, gap - SLEEP_S)]).catch(() => undefined);
    try { return await box.fetch(input, init); } finally {
      ended.set(named, now());
      // What it held and did not use goes back; a call that ran past its hold is counted whole. A give-back that fails
      // leaves the hold counted: the day reads more used than it was, never less.
      const back = Math.ceil((now() - t0) / 1000) + SLEEP_S - BOX_HOLD_S;
      if (back) await Promise.all([add(db, mine, d, back), add(db, METER_KEY, d, back)]).catch((e: unknown) => say('cside.meter_settle', { use, back, message: why(e) }));
    }
  };
  return { ...env, CSIDE: { fetch } as unknown as Fetcher };
}

export interface MeterDay { day: string; perDay: number; used: number; by: Record<Use, number>; limited: string[] }

/** The day's C-Side as /admin shows it: seconds used, by use, and which counts would refuse the next call. */
export async function meterOf(db: D1Database, perDay: number, t = Date.now()): Promise<MeterDay> {
  const d = day(t);
  const at = await counts(db, d, [METER_KEY, ...USES.map((u) => `cside:${u}`)]);
  const by = Object.fromEntries(USES.map((u) => [u, at(`cside:${u}`)])) as Record<Use, number>;
  const used = at(METER_KEY);
  const limited = [...(used + BOX_HOLD_S > perDay ? ['house'] : []), ...USES.filter((u) => by[u] + BOX_HOLD_S > Math.floor(perDay * SHARES[u]))];
  return { day: d, perDay, used, by, limited };
}

/**
 * Whether the day's budget has room for one more call from this box (x-box): false once the house or its use would
 * refuse the next hold. Asked before a look is begun, so an upload past the day's budget is put off as such
 * (src/make/inspect.ts played), not tried and failed. Where no cap is set or the count cannot be read, the meter decides.
 */
export async function roomFor(env: MeterEnv, box: string, now = Date.now()): Promise<boolean> {
  const perDay = Math.floor(Number(env.CSIDE_DAY_SECONDS));
  if (!env.CSIDE || !env.DB || !(perDay > 0)) return true;
  const m = await meterOf(env.DB, perDay, now).catch(() => null);
  return !m || !(m.limited.includes('house') || m.limited.includes(useOf(box)));
}
