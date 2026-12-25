import { placeOf, readWeather, type Fetch } from '../weather/weather.js';

/*
 * The beat (the daily weather work as the system's health check). Each keeper tick (wrangler.toml, every
 * 30 min) hands one beat to the runs queue; the beat reads the weather at Seoul from MET Norway and writes what it got.
 * A fresh, ok beat means the cron fires, the queue delivers, a source answers and D1 takes a write. It calls no model,
 * so it says nothing of the model rails. /api/health tells anyone whether it beat, and no more.
 */
export interface BeatEnv { DB?: D1Database; RELEASE?: string }
export interface BeatMsg { readonly beat: 'weather' }
export interface Beat { ok: boolean; code: string; at: number | null; release: string | null }
/** Two ticks missed and a little more: past this the beat is not ok. */
export const BEAT_STALE_MS = 75 * 60_000;

export const isBeat = (m: unknown): m is BeatMsg => typeof m === 'object' && m !== null && (m as BeatMsg).beat === 'weather';

export async function beat(env: BeatEnv, get: Fetch = fetch, now = Date.now()): Promise<boolean> {
  if (!env.DB) return false;
  const w = await readWeather(placeOf('KR'), get, true);
  await env.DB.prepare('INSERT INTO beats (name, ok, code, release, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET ok = excluded.ok, code = excluded.code, release = excluded.release, at = excluded.at')
    .bind('weather', w ? 1 : 0, w ? '' : 'SOURCE', env.RELEASE ?? null, now).run();
  return Boolean(w);
}

export async function beatOf(db: D1Database, now = Date.now()): Promise<Beat> {
  const r = await db.prepare('SELECT ok, code, release, at FROM beats WHERE name = ?').bind('weather').first<{ ok: number; code: string; release: string | null; at: number }>();
  if (!r) return { ok: false, code: 'NEVER', at: null, release: null };
  if (now - r.at > BEAT_STALE_MS) return { ok: false, code: 'STALE', at: r.at, release: r.release };
  return { ok: r.ok === 1, code: r.code, at: r.at, release: r.release };
}

/** The browser that looks at pages (src/page/checks.ts) may go this long without an answer before the system is not ok. */
export const LOOKS_SILENT_MS = 10 * 60_000;

/** What a look came to: an answer, or none. The row's time is the last answer's, or the first look's that got none. */
export async function lookBeat(env: BeatEnv, answered: boolean, now = Date.now()): Promise<void> {
  await env.DB?.prepare(`INSERT INTO beats (name, ok, code, release, at) VALUES ('looks', ?1, ?2, ?3, ?4)
    ON CONFLICT (name) DO UPDATE SET ok = excluded.ok, code = excluded.code, release = excluded.release, at = CASE excluded.ok WHEN 1 THEN excluded.at ELSE at END`)
    .bind(answered ? 1 : 0, answered ? '' : 'NO_ANSWER', env.RELEASE ?? null, now).run().catch(() => undefined);
}

/** Whether looks are answered: not so once one got no answer and none has been answered for LOOKS_SILENT_MS. */
export async function looksAnswer(db: D1Database, now = Date.now()): Promise<boolean> {
  const r = await db.prepare("SELECT ok, at FROM beats WHERE name = 'looks'").first<{ ok: number; at: number }>();
  return !r || r.ok === 1 || now - r.at <= LOOKS_SILENT_MS;
}
