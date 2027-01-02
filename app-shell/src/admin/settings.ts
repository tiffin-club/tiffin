import { LATEST } from '../model/family.js';

/*
 * The settings read without a deploy. Each is an env name the code already reads, so a row in `settings` is laid over the
 * Worker's env at the start of a request, a run or a tick (`tuned`), and every place that reads the env reads the row. One
 * with no row keeps the value in code or wrangler.toml, and a row out of its bounds is not read. Deterministic state, so
 * code (CLAUDE.md "Where the model goes").
 */
export type Knob = { key: string; env: string } & ({ kind: 'choice'; choices: readonly string[] } | { kind: 'int'; min: number; max: number });

const MODELS = [LATEST.opus, LATEST.sonnet, LATEST.haiku] as const;
export const KNOBS: readonly Knob[] = [
  { key: 'model_top', env: 'HOUSE_MODEL_TOP', kind: 'choice', choices: MODELS },
  { key: 'model_write', env: 'HOUSE_MODEL_WRITE', kind: 'choice', choices: MODELS },
  { key: 'model_data', env: 'HOUSE_MODEL_DATA', kind: 'choice', choices: MODELS },
  { key: 'sight', env: 'HOUSE_SIGHT', kind: 'choice', choices: ['off', 'on'] },
  { key: 'turn_default', env: 'HOUSE_TURN', kind: 'choice', choices: ['push', 'paper', 'cube', 'fade'] },
  { key: 'makes_per_day', env: 'MAKES_PER_DAY', kind: 'int', min: 1, max: 1000 },
  { key: 'pages_per_day', env: 'PAGES_PER_DAY', kind: 'int', min: 1, max: 1000 },
  { key: 'uploads_per_day', env: 'UPLOADS_PER_DAY', kind: 'int', min: 1, max: 1000 },
  { key: 'looks_per_day', env: 'LOOKS_PER_DAY', kind: 'int', min: 1, max: 10_000 },
  { key: 'changes_per_day', env: 'CHANGES_PER_DAY', kind: 'int', min: 1, max: 10_000 },
  { key: 'tts_micros_per_char', env: 'TTS_MICROS_PER_CHAR', kind: 'int', min: 1, max: 10_000 },
  { key: 'tts_month_micros', env: 'TTS_MONTH_MICROS', kind: 'int', min: 0, max: 1_000_000_000 },
  { key: 'legal_desk', env: 'LEGAL_DESK', kind: 'choice', choices: ['closed', 'open'] },
  { key: 'squirrel_items_max', env: 'SQUIRREL_ITEMS_MAX', kind: 'int', min: 1, max: 60 },
];

/** A value as the setting keeps it, or null where it is not one the setting takes. */
export function valueOf(k: Knob, v: unknown): string | null {
  if (k.kind === 'choice') return typeof v === 'string' && k.choices.includes(v) ? v : null;
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= k.min && n <= k.max ? String(n) : null;
}

export interface SettingsEnv { DB?: D1Database; PLACE?: string }
/** Hermes and staging share one D1: each reads its own rows, hermes' under its name. */
export const knobKey = (env: { PLACE?: string }, key: string): string => (env.PLACE === 'hermes' ? 'hermes:' + key : key);
type Row = { key: string; value: string };

/** The rows, read at most every 10 s in one Worker, from the copy nearest to it (src/page/near.ts). */
const FRESH_MS = 10_000, STALE_MS = 60_000;
let cache: { at: number; rows: Row[] } | null = null;
export const forget = (): void => { cache = null; };
const read = async (db: D1Database, now: number): Promise<Row[]> => {
  const near = typeof db.withSession === 'function' ? db.withSession('first-unconstrained') as unknown as D1Database : db, was = cache?.rows ?? [];
  const rows = (await near.prepare('SELECT key, value FROM settings').all<Row>().catch(() => ({ results: was }))).results;
  cache = { at: now, rows };
  return rows;
};
/** Those of less than a minute ago are given while newer ones are read after the answer (`wait`): nobody waits for what seldom changes. */
export async function rowsOf(db: D1Database, now = Date.now(), wait?: (p: Promise<unknown>) => void): Promise<Row[]> {
  if (cache && now - cache.at < FRESH_MS) return cache.rows;
  if (!cache || !wait || now - cache.at >= STALE_MS) return read(db, now);
  const { rows } = cache;
  // One reads for everyone who asks meanwhile.
  cache = { at: now, rows };
  wait(read(db, now));
  return rows;
}

/** The env with each set row laid over it, as every request, run and tick sees it. */
export async function tuned<E extends SettingsEnv>(env: E, wait?: (p: Promise<unknown>) => void): Promise<E> {
  if (!env.DB) return env;
  const rows = await rowsOf(env.DB, Date.now(), wait);
  if (!rows.length) return env;
  const over: Record<string, string> = {};
  for (const k of KNOBS) { const r = rows.find((x) => x.key === knobKey(env, k.key)); const v = r && valueOf(k, r.value); if (v) over[k.env] = v; }
  return { ...env, ...over };
}
