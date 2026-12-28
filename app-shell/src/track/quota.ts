/*
 * What a person may start in one UTC day (spec 12-16: uploads and new tiffins are not free to the house, and a script
 * could make thousands). Counted on `spend` as `<what>:<person>`, so deleting the account deletes the counts too.
 */
import { isTwin } from '../gate.js';

/** The day's own pages: 20. A twin opens it in wrangler.toml's [env.staging]/[env.hermes] vars (UPLOADS_PER_DAY, as #597 did for makes); production keeps 20. */
export const UPLOADS_PER_DAY = 20, TIFFINS_PER_DAY = 10;

export interface QuotaEnv { APP_ORIGIN?: string; /** A twin's own day's uploads, from wrangler.toml's env vars. Production never sets it. */ UPLOADS_PER_DAY?: string; /** A twin's own day's new tiffins, the same way (12-20). */ TIFFINS_PER_DAY?: string }

/**
 * A person's day's cap: production's constant; on a twin its own count (1 to 1000), or none where it says `off` (owner
 * 12-21: the caps are production's barrier against abuse, and on a twin they stopped the development). Never production's.
 */
export const dayCap = (env: { APP_ORIGIN?: string }, said: string | undefined, dflt: number): number => {
  if (!isTwin(env)) return dflt;
  if (said === 'off') return Infinity;
  const n = Number(said);
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : dflt;
};

/** The most pages a person uploads themself in a day. */
export const uploadsADay = (env: QuotaEnv): number => dayCap(env, env.UPLOADS_PER_DAY, UPLOADS_PER_DAY);

/** The most new tiffins a person starts in a day. */
export const tiffinsADay = (env: QuotaEnv): number => dayCap(env, env.TIFFINS_PER_DAY, TIFFINS_PER_DAY);

const count = async (db: D1Database, key: string): Promise<number> =>
  (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(key, new Date().toISOString().slice(0, 10)).first<{ n: number }>())?.n ?? 0;

/** Counts one page the person uploaded themself; false once the day's are spent. */
export const spendUpload = async (env: { DB: D1Database } & QuotaEnv, personId: string): Promise<boolean> =>
  (await count(env.DB, 'upload:' + personId)) <= uploadsADay(env);

/** The most times one page is changed in a day: far past any person's work, and short of an app that never stops. */
export const CHANGES_PER_DAY = 100;
export const changesADay = (env: { CHANGES_PER_DAY?: string }): number => (/^[1-9]\d*$/.test(env.CHANGES_PER_DAY ?? '') ? Number(env.CHANGES_PER_DAY) : CHANGES_PER_DAY);
/** Counts one change of a page; false once the page's day is spent. No other page waits for it, and no new one. */
export const spendChange = async (env: { DB: D1Database; CHANGES_PER_DAY?: string }, page: string): Promise<boolean> =>
  (await count(env.DB, 'change:' + page)) <= changesADay(env);

/** Whether the person may have a tiffin of this key: one already kept always; a new one counts against the day. */
export async function roomForTiffin(db: D1Database, personId: string, key: string, env: QuotaEnv = {}): Promise<boolean> {
  if (await db.prepare('SELECT 1 FROM tracks WHERE person_id = ? AND key = ?').bind(personId, key).first()) return true;
  return (await count(db, 'tiffin:' + personId)) <= tiffinsADay(env);
}
