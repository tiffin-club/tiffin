import { copyMade } from './meta.js';
import { publishPage, type PageEnv } from './bundle.js';
import { featRead } from './feat.js';
import { originalOf } from './copy.js';
import { playing } from './line.js';
import { canSee, shownTo, type LinkEnv } from './link.js';
import { HELD } from './report.js';
import { shownTerms } from './terms.js';
import { rowOf } from './bundle.js';
import type { Fetch } from '../track/sources.js';

/*
 * A spin-off (CONTEXT.md; called a remix until 2026-12-25, as the column, the routes and the names here still are): a work its maker allows can be copied into a person's own Mine, and their agent changes it
 * from there (update_page). Off until the maker turns it on (pages.remix_ok, on the original): no other page is copied.
 * The starters tiffin picked (Profile → Templates) are those of them their makers allow. The copy is a new upload of
 * the person's, through the same gate and day's count as any other, and names the original (pages.remixed_from). An agent
 * may read the code of such a work without copying it (source.ts studyOf).
 */

/** How many starters Profile → Templates lists. */
export const STARTERS_SHOWN = 8;
const UP = 'p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.hidden_at IS NULL';

const stands = async (db: D1Database, id: string, and = ''): Promise<boolean> => Boolean(await db.prepare(`SELECT 1 FROM pages p WHERE p.id = ? AND p.origin != 'journal' AND ${UP} AND p.id NOT IN (${HELD}) ${and}`).bind(id).first());
/** The original allows it: asked of a page or of its Lounge copy alike. */
export const remixAllowed = async (db: D1Database, id: string): Promise<boolean> => stands(db, await originalOf(db, id), 'AND p.remix_ok = 1');

/** The maker says whether others may remix a page of theirs, said of the original. False for a page that is not theirs. */
export async function allowRemix(db: D1Database, person: string, id: string, on: boolean): Promise<boolean> {
  const r = await db.prepare("UPDATE pages SET remix_ok = ?1, remix_asked_at = COALESCE(remix_asked_at, ?4) WHERE id = ?2 AND made_by = ?3 AND origin != 'journal'").bind(on ? 1 : 0, await originalOf(db, id), person, Date.now()).run();
  return (r.meta.changes ?? 0) > 0;
}

/** Whether to ask the maker now if others may remix the page: once for each page, as it first goes to the Lounge, and never where they have said. */
export const askRemix = async (db: D1Database, id: string, now = Date.now()): Promise<boolean> =>
  Boolean(await db.prepare("UPDATE pages SET remix_asked_at = ? WHERE id = ? AND remix_ok = 0 AND remix_asked_at IS NULL AND origin != 'journal' RETURNING id").bind(now, await originalOf(db, id)).first());

export interface Starter { id: string; title: string; tiffin: string; color: string; cover?: string }

/** The starters of this place, in the order picked. */
export async function startersOf(db: D1Database, place: string): Promise<Starter[]> {
  return (await db.prepare(`SELECT p.id, p.title, t.subject, p.color, p.cover FROM starter_pages s JOIN pages p ON p.id = s.page_id JOIN tracks t ON t.id = p.track_id WHERE p.place = ? AND ${UP} AND COALESCE((SELECT o.remix_ok FROM pages o WHERE o.id = p.copy_of), p.remix_ok) = 1 ORDER BY s.rank, s.at LIMIT ?`)
    .bind(place, STARTERS_SHOWN).all<{ id: string; title: string; subject: string; color: string; cover: string | null }>()).results
    .map((r) => ({ id: r.id, title: r.title, tiffin: r.subject, color: r.color, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}) }));
}

/** Someone at tiffin picks a page as a starter, or takes it off (the admin's review act 'starter'). */
export async function setStarter(db: D1Database, page: unknown, on: unknown, rank: unknown = 0, now = Date.now()): Promise<{ ok: true } | { error: string }> {
  if (typeof page !== 'string' || !(await db.prepare('SELECT 1 FROM pages WHERE id = ?').bind(page).first())) return { error: 'NOT_FOUND' };
  if (on === false) await db.prepare('DELETE FROM starter_pages WHERE page_id = ?').bind(page).run();
  else await db.prepare('INSERT INTO starter_pages (page_id, rank, at) VALUES (?, ?, ?) ON CONFLICT (page_id) DO UPDATE SET rank = excluded.rank').bind(page, Number.isFinite(Number(rank)) ? Math.round(Number(rank)) : 0, now).run();
  return { ok: true };
}

/** They asked something of it as they played it by its link, and that link is live still (src/ask/asks.ts): the AI that takes the ask holds no key. */
const askedBy = async (db: D1Database, person: string, row: { id: string; link_gen: number }): Promise<boolean> =>
  row.link_gen > 0 && Boolean(await db.prepare("SELECT 1 FROM asks WHERE person_id = ? AND seen_id = ? AND gen = ? AND state IN ('waiting', 'taken')").bind(person, row.id, row.link_gen).first());

/**
 * The page, where the person may play it (the Lounge, a link's `key`, or their own) and its maker lets others remix it; asked at every read.
 * One its maker showed them (src/ask/asks.ts) is open to them alone, whatever it says to others: it was shown to be gone on from.
 */
export async function openTo(env: Pick<PageEnv, 'PLACE'> & { DB: D1Database }, person: string, id: string, key: string | null = null): Promise<Awaited<ReturnType<typeof rowOf>>> {
  const row = await rowOf(env.DB, id, env.PLACE ?? '');
  if (!row) return null;
  if (await shownTo(env.DB, row.id, person)) return await stands(env.DB, row.id) ? row : null;
  return (await canSee(env as LinkEnv & { DB: D1Database }, row, person, key) || await askedBy(env.DB, person, row)) && await remixAllowed(env.DB, id) ? row : null;
}

const base64 = (b: ArrayBuffer): string => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

/** What the first version of a copy says of itself. Until there is a second, nothing in it is another's than its original (line.ts). */
export const COPIED = 'Spin-off of ';

/**
 * A page made the person's own: its html, files and data, as a new page of theirs. Only one they may play (the Lounge,
 * a link's `key`, or their own) whose original allows it.
 */
export async function remixPage(env: Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv, person: string, id: string, get: Fetch = fetch, key: string | null = null): Promise<[{ id: string; title: string } | { error: string }, number]> {
  if (!(await openTo(env, person, id, key))) return [{ error: 'NOT_FOUND' }, 404];
  const s = await env.DB.prepare(`SELECT p.id, p.title, p.subtitle, p.color, p.cover, p.feat, p.datasets, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND ${UP}`)
    .bind(id).first<{ id: string; title: string; subtitle: string | null; color: string; cover: string | null; feat: string | null; datasets: string | null; subject: string }>();
  if (!s) return [{ error: 'NOT_FOUND' }, 404];
  const [html, data] = await Promise.all([env.R2.get(`pages/${id}/index.html`), env.R2.get(`pages/${id}/data.json`)]);
  if (!html) return [{ error: 'NOT_FOUND' }, 404];
  const assets: { name: string; base64: string }[] = [];
  for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: `pages/${id}/assets/`, ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) { const f = await env.R2.get(o.key); if (f) assets.push({ name: o.key.slice(`pages/${id}/assets/`.length), base64: base64(await f.arrayBuffer()) }); }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  const f = featRead(s.feat), credits = (await shownTerms(env.DB, id)).provenance?.attribution;
  const [out, status] = await publishPage(env, person, {
    subject: s.subject, title: s.title, ...(s.subtitle ? { subtitle: s.subtitle } : {}), color: s.color, html: await html.text(), assets,
    ...(data ? { data: JSON.parse(await data.text()) as unknown } : {}), ...(s.cover && assets.some((a) => a.name === s.cover) ? { cover: s.cover } : {}),
    ...(f?.cat ? { category: f.cat } : {}), ...(f?.tags ? { tags: f.tags } : {}), ...(f?.aud ? { audience: f.aud } : {}), ...(s.datasets ? { datasets: JSON.parse(s.datasets) as unknown } : {}),
    ...(credits ? { provenance: { attribution: credits } } : {}), change_description: COPIED + s.title,
  }, get, 'person', undefined, await playing(env, id));
  if ('error' in out) return [out, status];
  await copyMade(env.DB, await originalOf(env.DB, id), out.id);
  return [{ id: out.id, title: out.title }, 200];
}
