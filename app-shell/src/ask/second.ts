import { copyIdOf, originalOf, SHARED } from '../page/copy.js';
import { filesAt, type LinkEnv } from '../page/link.js';
import { HELD } from '../page/report.js';

/*
 * A second work put with the one a person says something to (CONTEXT.md, Ask): "these two, together". It is one of their own, or
 * one in the Lounge whose maker lets others make spin-offs of it. What comes of the ask is what came of any: a change of their
 * page, or a spin-off of someone else's. The second stays as it is, and is named in the Details of what it went into.
 */
type Env = LinkEnv & { DB: D1Database; PLACE?: string };
export interface Second { page: string; title: string; color: string; cover?: string }
interface Shown { id: string; title: string; color: string | null; cover: string | null; link_gen: number; lounge_at: number | null }

/** How many are offered, and how many of those seen last are asked after. */
const OFFERED = 24, SEEN = 8;
const UP = 'p.deleted_at IS NULL AND p.disabled_at IS NULL AND p.hidden_at IS NULL';
const face = async (env: Env, r: Shown): Promise<Second> => ({ page: r.id, title: r.title, color: r.color || '#111', ...(r.cover ? { cover: `${await filesAt(env, r)}assets/${r.cover}` } : {}) });

/** What can be put with a page: what they had on the stage last (`seen`), then their own by when each last changed, then what they like. */
export async function secondsOf(env: Env, person: string, page: string, seen: readonly string[]): Promise<Second[]> {
  const id = await originalOf(env.DB, page), last = seen.filter((s) => /^pg_[a-z0-9]+$/.test(s)).slice(0, SEEN);
  const rows = (await env.DB.prepare(`SELECT p.id, p.title, p.color, p.cover, p.link_gen, p.lounge_at, (SELECT MIN(j.key) FROM json_each(?3) j WHERE j.value IN (p.id, p.copy_of)) AS was,
      p.made_by = ?1 AS own, (SELECT MAX(l.at) FROM marks l WHERE l.page_id IN (p.id, p.copy_of) AND l.person_id = ?1 AND l.kind IN ('like', 'favorite')) AS liked
    FROM pages p WHERE p.place = ?2 AND ${UP} AND p.id NOT IN (?4, ?5) AND ((p.made_by = ?1 AND p.origin NOT IN ('journal', '${SHARED}') AND p.mine_hidden_at IS NULL AND p.take_of IS NULL)
      OR (p.made_by != ?1 AND p.lounge_at IS NOT NULL AND p.origin != 'journal' AND p.id NOT IN (${HELD}) AND COALESCE((SELECT o.remix_ok FROM pages o WHERE o.id = p.copy_of), p.remix_ok) = 1 AND (was IS NOT NULL OR liked IS NOT NULL)))
    ORDER BY was IS NULL, was, own DESC, CASE WHEN own THEN p.updated_at ELSE liked END DESC, p.id LIMIT ${OFFERED}`).bind(person, env.PLACE ?? '', JSON.stringify(last), id, await copyIdOf(id)).all<Shown>()).results;
  return Promise.all(rows.map((r) => face(env, r)));
}

/** Those the person's own asks name, to show beside their words. */
export async function secondsIn(env: Env, ids: readonly (string | null)[]): Promise<Map<string, Second>> {
  const all = [...new Set(ids.filter((x) => x !== null))]; if (!all.length) return new Map();
  const rows = (await env.DB.prepare(`SELECT p.id, p.title, p.color, p.cover, p.link_gen, p.lounge_at FROM pages p WHERE p.id IN (${all.map(() => '?').join(',')}) AND ${UP}`).bind(...all).all<Shown>()).results;
  return new Map(await Promise.all(rows.map(async (r) => [r.id, await face(env, r)] as const)));
}

/** What a page has in it of other works, by the asks that came to it, as the asker may know them: their own, and what is in the Lounge. */
export async function withIn(db: D1Database, page: string, asker: string | null): Promise<{ id: string; title: string; open: true }[]> {
  return (await db.prepare(`SELECT p.id, p.title FROM pages p WHERE p.id IN (SELECT with_id FROM asks WHERE made_id = ?1 AND state = 'done' AND made_version IS NOT NULL) AND ${UP} AND (p.made_by = ?2 OR (p.lounge_at IS NOT NULL AND p.id NOT IN (${HELD}))) ORDER BY p.title`)
    .bind(await originalOf(db, page), asker ?? '').all<{ id: string; title: string }>()).results.map((r) => ({ ...r, open: true as const }));
}
