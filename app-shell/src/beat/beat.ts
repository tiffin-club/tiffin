import { placeOf, readWeather, type Fetch } from '../weather/weather.js';

/*
 * The beat (the daily weather work as the system's health check). Each keeper tick (wrangler.toml, every
 * 30 min) hands one beat to the runs queue; the beat reads the weather at Seoul from Open-Meteo and writes what it got.
 * A fresh, ok beat means the cron fires, the queue delivers, a source answers and D1 takes a write. It calls no model,
 * so it says nothing of the model rails. /api/health tells anyone whether it beat; /admin tells how.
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
