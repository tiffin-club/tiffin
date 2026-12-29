/*
 * Share from Mine is one action (owner 12-18, VC Lounge S5): it sends a copy of the page to the Lounge, and the link
 * that goes out (KakaoTalk, iMessage) opens that copy, with no key. The copy's id is known before the tap (it is derived
 * from the page's), so the share sheet opens on the tap itself, as iOS asks, and the copy is made beside it.
 * The copy is the owner's page in the Lounge (origin 'share'): not listed in Mine, refreshed from the page on each share,
 * and gone when the page is deleted. Its files are the page's own, copied (its front, og:image, comes with them).
 */
import { opens } from './door.js';
import { LINES, noted, type Change } from './changes.js';
import { HELD } from './report.js';
import { current, filesStamp, record, stampOf } from './versions.js';
import { weigh } from './weight.js';

export const SHARED = 'share';

const hex36 = (b: ArrayBuffer): string => Array.from(new Uint8Array(b).slice(0, 20), (x) => (x % 36).toString(36)).join('');
/** The id of a page's Lounge copy: the same for the same page, always. */
export async function copyIdOf(id: string): Promise<string> {
  return 'pg_' + hex36(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lounge-copy:' + id)));
}

interface CopyEnv { DB: D1Database; R2: R2Bucket; PLACE?: string }
type Row = { id: string; track_id: string; title: string; subtitle: string | null; cover: string | null; color: string; updated_at: number; feat: string | null; datasets: string | null; remixed_from: string | null; remixed_version: number | null };

/**
 * The page an id stands for: itself, or the original of a Lounge copy. Numbers and words are kept on the original
 * (owner 2026-12-24). A copy from before pages.copy_of is matched once, by deriving its owner's pages' copy ids.
 */
export async function originalOf(db: D1Database, id: string): Promise<string> {
  if (!id.startsWith('pg_')) return id;
  const r = await db.prepare('SELECT origin, copy_of, made_by FROM pages WHERE id = ?').bind(id).first<{ origin: string; copy_of: string | null; made_by: string }>();
  if (!r || r.origin !== SHARED) return id;
  if (r.copy_of) return r.copy_of;
  const own = (await db.prepare('SELECT id FROM pages WHERE made_by = ? AND origin != ?').bind(r.made_by, SHARED).all<{ id: string }>()).results;
  for (const o of own) if (await copyIdOf(o.id) === id) {
    await db.prepare('UPDATE pages SET copy_of = ? WHERE id = ?').bind(o.id, id).run();
    return o.id;
  }
  return id;
}

/** When the work a page shows was made, in SQL: a Lounge copy is the page it was copied from, so a chapter shared late keeps its place. `p`: the query's name for the page. */
export const madeAt = (p: string): string => `COALESCE((SELECT o.made_at FROM pages o WHERE o.id = ${p}.copy_of), ${p}.made_at)`;

/** Both ids what was said of a page may sit under: the original's, and its copy's (from before the two were one). */
export async function idsOf(db: D1Database, id: string): Promise<[string, string]> {
  const original = await originalOf(db, id);
  return [original, original.startsWith('pg_') ? await copyIdOf(original) : original];
}

/** idsOf for a list, in few queries: each listed id to its original's and its copy's. */
export async function groupsOf(db: D1Database, ids: readonly string[]): Promise<Map<string, [string, string]>> {
  const pg = ids.filter((x) => x.startsWith('pg_')), of = new Map<string, string>();
  for (let i = 0; i < pg.length; i += 90) {
    const part = pg.slice(i, i + 90);
    const rows = (await db.prepare(`SELECT id, copy_of FROM pages WHERE origin = '${SHARED}' AND id IN (${part.map(() => '?').join(',')})`).bind(...part).all<{ id: string; copy_of: string | null }>()).results;
    for (const r of rows) of.set(r.id, r.copy_of ?? await originalOf(db, r.id));
  }
  return new Map(await Promise.all(ids.map(async (id): Promise<[string, [string, string]]> => {
    const original = of.get(id) ?? id;
    return [id, [original, original.startsWith('pg_') ? await copyIdOf(original) : original]];
  })));
}

/**
 * How many works other people made from each of these pages (originals, pages.remixed_from) and put in the Lounge. One
 * that is private, or shared by its link alone, is not counted: its page is told to nobody.
 */
export async function madeFrom(db: D1Database, ids: readonly string[]): Promise<Map<string, number>> {
  const parts = Array.from({ length: Math.ceil(ids.length / 90) }, (_, i) => ids.slice(i * 90, i * 90 + 90));
  return new Map((await Promise.all(parts.map(async (part) => (await db.prepare(`SELECT c.remixed_from AS id, COUNT(DISTINCT COALESCE(c.copy_of, c.id)) AS n FROM pages c JOIN pages o ON o.id = c.remixed_from
      WHERE c.remixed_from IN (${part.map(() => '?').join(',')}) AND c.made_by != o.made_by AND c.lounge_at IS NOT NULL AND c.hidden_at IS NULL AND c.disabled_at IS NULL AND c.deleted_at IS NULL AND c.id NOT IN (${HELD}) GROUP BY c.remixed_from`)
    .bind(...part).all<{ id: string; n: number }>()).results))).flat().map((r) => [r.id, r.n]));
}

/** Sends (or brings up to date) the owner's page's copy to the Lounge. 404 for a page that is not theirs here, or is a copy. */
export async function shareCopy(env: CopyEnv, personId: string, id: string, now = Date.now()): Promise<[{ id: string } | { error: string }, number]> {
  const r = await env.DB.prepare("SELECT id, track_id, title, subtitle, cover, color, updated_at, feat, datasets, remixed_from, remixed_version FROM pages WHERE id = ? AND made_by = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL AND origin != ?")
    .bind(id, personId, env.PLACE ?? '', SHARED).first<Row>();
  if (!r) return [{ error: 'NOT_FOUND' }, 404];
  const to = await copyIdOf(id);
  // Brought up to date: a change of the copy's only when the page has changed since the copy was last made.
  const had = await env.DB.prepare('SELECT (SELECT MAX(at) FROM page_versions WHERE page_id = ?2) AS last, updated_at FROM pages WHERE id = ?1').bind(to, id).first<{ last: number | null; updated_at: number }>();
  const now0 = await current(env, r);
  for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `pages/${id}/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) {
      const got = await env.R2.get(o.key);
      if (got) await env.R2.put(`pages/${to}/${o.key.slice(`pages/${id}/`.length)}`, await got.arrayBuffer(), { httpMetadata: got.httpMetadata });
    }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  await opens(env.DB, id).run();
  await env.DB.prepare(`INSERT INTO pages (id, track_id, made_by, title, subtitle, cover, color, made_at, updated_at, lounge_at, origin, take_of, place, feat, datasets, remixed_from, remixed_version, copy_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET copy_of = excluded.copy_of, title = excluded.title, subtitle = excluded.subtitle, cover = excluded.cover, color = excluded.color, feat = excluded.feat, datasets = excluded.datasets, remixed_from = excluded.remixed_from, updated_at = excluded.updated_at, hidden_at = NULL, lounge_at = COALESCE(pages.lounge_at, excluded.lounge_at)`)
    .bind(to, r.track_id, personId, r.title, r.subtitle, r.cover, r.color, now, now, now, SHARED, env.PLACE ?? '', r.feat, r.datasets, r.remixed_from, r.remixed_version, id).run();
  // Its files as they were copied, so what a browser kept of the copy is asked for anew when one of them changed (link.ts filesAt).
  if (await stampOf(now0.files) !== await filesStamp(env.DB, to)) {
    await record(env.DB, to, { ...now0, by: 'person', via: 'http', message: null }, now);
    // Another first screen, so another moving cover (loop.ts); shared again as it was, the copy keeps the one it has.
    await env.DB.prepare('UPDATE pages SET loop = NULL WHERE id = ?').bind(to).run();
  }
  if (!had) await noted(env.DB, to, { at: now, by: 'person', via: 'publish', line: LINES.publish(r.title) });
  else if ((had.last ?? 0) > had.updated_at) await noted(env.DB, to, { at: now, by: 'person', via: 'update', line: LINES.update(null) });
  await weigh(env, to, now);
  return [{ id: to }, 200];
}

/** New data of a page reaches its Lounge copy too: the same work, so the Lounge shows it alive, not as it was shared. */
export async function copyTakes(env: CopyEnv, person: string, id: string, data: string, c: Change): Promise<void> {
  const copy = await copyIdOf(id);
  if (!(await env.DB.prepare('SELECT 1 FROM pages WHERE id = ? AND origin = ? AND made_by = ?').bind(copy, SHARED, person).first())) return;
  // The copy may already show it: then nothing of it has changed.
  if (await (await env.R2.get(`pages/${copy}/data.json`))?.text() === data) return;
  await env.R2.put(`pages/${copy}/data.json`, data, { httpMetadata: { contentType: 'application/json' } });
  await env.DB.prepare('UPDATE pages SET updated_at = MAX(updated_at + 1, ?) WHERE id = ?').bind(c.at, copy).run();
  await noted(env.DB, copy, c);
}
