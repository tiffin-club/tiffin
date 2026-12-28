import { pipeInto, readSource, storedSeen, type Fetch, type Read, type Seen } from '../track/sources.js';
import { kept, storedUpkeep } from '../track/upkeep.js';
import { patchData, type PageEnv } from './bundle.js';
import { sourceChanged, stillOf } from './maintainer.js';

/*
 * The pipes' clock: a page whose data comes from a public API is moved by its pipe on its tiffin's cadence, with no model
 * (src/track/sources.ts pipeInto). It is the core's, so every place has it. What has to be read and written again is the
 * keeper's (src/keep/keeper.ts), where there is one; the keeper moves the pipes of the tiffins it keeps by the same `movePipes`.
 */
type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
/** read: false where none of its APIs answered, and it is asked again in WAIT_MS. */
export interface Piped { tiffin: string; read: boolean; moved: number }

/** A tiffin's keeping is held at most this long, and this long after one that failed. */
export const HOLD_MS = 20 * 60_000, WAIT_MS = 3 * 3600_000;
const PER_TICK = 20;

/** Takes the keeping of a tiffin until `until`, or false when another run holds it. */
export async function claim(db: D1Database, id: string, now: number, until: number): Promise<boolean> {
  await db.prepare('DELETE FROM held WHERE key = ? AND expires_at < ?').bind('keep:' + id, now).run();
  return Boolean(await db.prepare("INSERT INTO held (key, value, expires_at) VALUES (?, '1', ?) ON CONFLICT(key) DO NOTHING RETURNING key").bind('keep:' + id, until).first());
}
export const hold = (db: D1Database, id: string, until: number): Promise<unknown> => db.prepare('UPDATE held SET expires_at = ? WHERE key = ?').bind(until, 'keep:' + id).run();
export const release = (db: D1Database, id: string): Promise<unknown> => db.prepare('DELETE FROM held WHERE key = ?').bind('keep:' + id).run();

/** Reads a tiffin's sources by their rules, cheapest kind first (src/track/sources.ts), against what it saw last time. */
export async function readSources(db: D1Database, t: { id: string; upkeep: { sources: Read['source'][] } }, get: Fetch, now: number): Promise<{ read: Read[]; seen: Seen }> {
  const seen = storedSeen((await db.prepare('SELECT seen FROM tracks WHERE id = ?').bind(t.id).first<{ seen: string | null }>())?.seen ?? null);
  // All at once: one slow source holds up only itself (each read has its own limit, READ_MS).
  const read = await Promise.all(t.upkeep.sources.map((s) => readSource(s, seen[s.url], get, now)));
  return { read, seen: Object.fromEntries(read.map((r) => [r.source.url, r.mark])) };
}

/** Puts what the pipes among `read` say now into their pages. How many moved. */
export async function movePipes(env: Env, person: string, read: readonly Read[], now: number): Promise<number> {
  let moved = 0;
  const still = await stillOf(env.DB, read.flatMap((r) => (r.source.into && r.source.page ? [r.source.page] : [])));
  for (const r of read) {
    const { into, page } = r.source;
    if (!into || !page || r.same || !r.text) continue;
    // The page's own agent is woken on this same read, where its policy says so; a page whose pipe stands still is not moved.
    await sourceChanged(env.DB, page, r.source, now);
    if (still.has(page)) continue;
    const was = JSON.parse((await (await env.R2.get(`pages/${page}/data.json`))?.text()) ?? 'null') as unknown;
    const next = pipeInto(was, r.text, into);
    if (next === null) continue;
    const [out] = await patchData(env, person, page, next, 'pipe', null, Object.keys(into));
    if (!('error' in out)) moved++;
    else console.error(JSON.stringify({ level: 'error', event: 'pipe_refused', page, why: out.error, at: out.faults?.map((f) => `${f.code} ${f.at}`).slice(0, 5) }));
  }
  return moved;
}

/** One tick: the tiffins of this place that have a pipe and are due, the longest unkept first. One that failed waits its hold out and takes no other's turn. */
export async function pipesDue(env: PageEnv, now = Date.now(), get: Fetch = fetch): Promise<Piped[]> {
  if (!env.DB || !env.R2) return [];
  const db = env.DB, store = { ...env, DB: db, R2: env.R2 }, out: Piped[] = [];
  const due = (await db.prepare(`SELECT id, person_id AS person, upkeep FROM tracks WHERE place = ?1
      AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(upkeep) THEN upkeep ELSE '{}' END, '$.sources') s WHERE json_extract(s.value, '$.into') IS NOT NULL)
      AND (kept_at IS NULL OR kept_at + (CASE cadence WHEN 'weekly' THEN 604800000 ELSE 86400000 END) <= ?2)
      AND NOT EXISTS (SELECT 1 FROM held WHERE key = 'keep:' || tracks.id AND expires_at >= ?2)
    ORDER BY COALESCE(kept_at, 0), rowid LIMIT ${PER_TICK}`).bind(env.PLACE ?? '', now).all<{ id: string; person: string; upkeep: string }>()).results;
  for (const t of due) {
    const sources = (storedUpkeep(t.upkeep)?.sources ?? []).filter((s) => s.into && s.page);
    if (!sources.length || !(await claim(db, t.id, now, now + HOLD_MS))) continue;
    try {
      const { read, seen } = await readSources(db, { id: t.id, upkeep: { sources } }, get, now);
      if (!read.some((r) => r.same || r.text)) { await hold(db, t.id, now + WAIT_MS); out.push({ tiffin: t.id, read: false, moved: 0 }); continue; }
      const moved = await movePipes(store, t.person, read, now);
      // Its other sources, which a pipe does not read, keep the marks they had.
      await db.prepare("UPDATE tracks SET seen = json_patch(CASE WHEN json_valid(seen) THEN seen ELSE '{}' END, ?2) WHERE id = ?1").bind(t.id, JSON.stringify(seen)).run();
      await kept(db, t.id, 'tiffin', Math.max(now, Date.now()));
      await release(db, t.id);
      out.push({ tiffin: t.id, read: true, moved });
    } catch (e) {
      await hold(db, t.id, now + WAIT_MS);
      out.push({ tiffin: t.id, read: false, moved: 0 });
      console.error(JSON.stringify({ level: 'error', event: 'pipe_failed', tiffin: t.id, message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    }
  }
  return out;
}
