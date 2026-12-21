/*
 * A tiffin as a magazine (owner 2026-12-20, plan items 3 and 5): its chapters, first to latest, for the sheet Focus and Mine
 * open on it; the tiffins a person keeps in Mine, as covers (their own, and those they saved); and saving one. Saving keeps
 * their way back to the tiffin; it copies nothing. Someone else's tiffin shows only the chapters its maker sent to the Lounge.
 */
import { HELD } from './report.js';
import { featRead, type Feat } from './feat.js';
import { SHARED } from './copy.js';

/** A chapter as the app lists it (web/src/api.ts PageInfo). */
export type ChapterOut = { id: string; title: string; tiffin: string; tr: string; made: number; color: string; likes: number; cover?: string; lounge?: true; feat?: Feat };
type Row = { id: string; title: string; subject: string; tr: string; made_at: number; color: string; cover: string | null; lounge_at: number | null; feat: string | null };
const out = (r: Row): ChapterOut => ({ id: r.id, title: r.title, tiffin: r.subject, tr: r.tr, made: r.made_at, color: r.color, likes: 0, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}), ...(r.lounge_at ? { lounge: true as const } : {}), ...(featRead(r.feat) ? { feat: featRead(r.feat)! } : {}) });

/** Most chapters a sheet lists. */
export const CHAPTERS_SHOWN = 60;

/** A tiffin's chapters, first to latest: all its maker's own for its maker, else those in the Lounge. Null for none to show. */
export async function chaptersOf(db: D1Database, tr: string, personId: string | null, place = ''): Promise<{ tiffin: { id: string; subject: string; own: boolean; saved: boolean }; chapters: ChapterOut[] } | null> {
  const t = await db.prepare('SELECT id, subject, person_id FROM tracks WHERE id = ?').bind(tr).first<{ id: string; subject: string; person_id: string }>();
  if (!t) return null;
  const own = personId !== null && t.person_id === personId;
  // A maker's Lounge copies (copy.ts) are the same works as their pages: the maker sees each once, the others see the copies.
  const rows = (await db.prepare(`SELECT p.id, p.title, t.subject, t.id AS tr, p.made_at, p.color, p.cover, p.lounge_at, p.feat FROM pages p JOIN tracks t ON t.id = p.track_id
      WHERE p.track_id = ? AND p.place = ? AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.take_of IS NULL AND p.id NOT IN (${HELD})
      AND ${own ? 'p.origin != ?' : 'p.lounge_at IS NOT NULL AND ? IS NOT NULL'} ORDER BY p.made_at, p.rowid LIMIT ?`).bind(tr, place, SHARED, CHAPTERS_SHOWN).all<Row>()).results;
  if (!rows.length) return null;
  const saved = personId ? Boolean(await db.prepare('SELECT 1 FROM saved_tiffins WHERE person_id = ? AND track_id = ?').bind(personId, tr).first()) : false;
  return { tiffin: { id: t.id, subject: t.subject, own, saved }, chapters: rows.map(out) };
}

/** A tiffin's cover in Mine: its latest chapter (`id`, the page a tap plays) and its picture, how many chapters it has, and whether it is the person's own. */
export type Cover = { tr: string; id: string; subject: string; own: boolean; count: number; latest: number; cover?: string; color: string; title: string;
  /** How many of its chapters the person has seen (page_seen), whether its latest is still new to them, and when its first chapter came: Mine's shelves (web/src/shelves.ts). */
  seen: number; fresh: boolean; began: number };

/** The tiffins in a person's Mine: their own (with any page), then those they saved, latest chapter first. All of them
 * (P2-20, audit 12-21: Mine stopped at 60 without a word); 1000 only bounds a runaway account. */
export async function mineTiffins(db: D1Database, personId: string, place = ''): Promise<Cover[]> {
  const rows = (await db.prepare(`SELECT t.id AS tr, t.subject, t.person_id = ?1 AS own, COUNT(*) AS n, MAX(p.made_at) AS latest, MIN(p.made_at) AS began,
      COUNT(s.page_id) AS seen, MAX(CASE WHEN s.page_id IS NULL THEN p.made_at END) AS unseen,
      (SELECT q.id || char(9) || COALESCE(q.cover, '') || char(9) || q.color || char(9) || q.title FROM pages q WHERE q.track_id = t.id AND q.place = ?2 AND q.hidden_at IS NULL AND (q.mine_hidden_at IS NULL OR t.person_id != ?1) AND q.disabled_at IS NULL AND q.deleted_at IS NULL AND q.take_of IS NULL
        AND (t.person_id = ?1 AND q.origin != ?3 OR t.person_id != ?1 AND q.lounge_at IS NOT NULL) ORDER BY q.made_at DESC, q.rowid DESC LIMIT 1) AS top
    FROM tracks t JOIN pages p ON p.track_id = t.id LEFT JOIN page_seen s ON s.page_id = p.id AND s.person_id = ?1
    WHERE p.place = ?2 AND p.hidden_at IS NULL AND (p.mine_hidden_at IS NULL OR t.person_id != ?1) AND p.disabled_at IS NULL AND p.deleted_at IS NULL AND p.take_of IS NULL
      AND ((t.person_id = ?1 AND p.made_by = ?1 AND p.origin != ?3) OR (p.lounge_at IS NOT NULL AND p.id NOT IN (${HELD}) AND (t.id IN (SELECT track_id FROM saved_tiffins WHERE person_id = ?1) OR t.id IN (SELECT q.track_id FROM kept_pages k JOIN pages q ON q.id = k.page_id WHERE k.person_id = ?1))))
    GROUP BY t.id ORDER BY own DESC, latest DESC LIMIT 1000`).bind(personId, place, SHARED).all<{ tr: string; subject: string; own: number; n: number; latest: number; began: number; seen: number; unseen: number | null; top: string | null }>()).results;
  return rows.flatMap((r) => {
    const [id, cover, color, title] = (r.top ?? '').split('\t');
    if (!id) return [];
    return [{ tr: r.tr, id, subject: r.subject, own: Boolean(r.own), count: r.n, latest: r.latest, ...(cover ? { cover: `/play/${id}/assets/${cover}` } : {}), color: color || '#111', title: title ?? r.subject, seen: r.seen, fresh: r.unseen === r.latest, began: r.began }];
  });
}

/** Saves a tiffin to a person's Mine, or lets it go. Only a tiffin with a chapter in the Lounge can be saved. */
export async function saveTiffin(db: D1Database, personId: string, tr: string, on: boolean, now = Date.now()): Promise<boolean> {
  if (!on) { await db.prepare('DELETE FROM saved_tiffins WHERE person_id = ? AND track_id = ?').bind(personId, tr).run(); return true; }
  if (!(await db.prepare('SELECT 1 FROM pages WHERE track_id = ? AND lounge_at IS NOT NULL AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL LIMIT 1').bind(tr).first())) return false;
  await db.prepare('INSERT INTO saved_tiffins (person_id, track_id, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(personId, tr, now).run();
  return true;
}

/** A page its owner hid from Mine (D3), as Profile → Hidden lists it. */
export type HiddenPage = { id: string; title: string; tiffin: string; color: string; cover?: string };

/** The person's own pages hidden from Mine, the latest hidden first: what Profile → Hidden shows them again from. */
export async function hiddenOf(db: D1Database, personId: string, place = ''): Promise<HiddenPage[]> {
  const rows = (await db.prepare(`SELECT p.id, p.title, t.subject, p.color, p.cover FROM pages p JOIN tracks t ON t.id = p.track_id
    WHERE p.made_by = ? AND p.place = ? AND p.mine_hidden_at IS NOT NULL AND p.deleted_at IS NULL AND p.disabled_at IS NULL AND p.origin != ?
    ORDER BY p.mine_hidden_at DESC LIMIT 200`).bind(personId, place, SHARED).all<{ id: string; title: string; subject: string; color: string; cover: string | null }>()).results;
  return rows.map((r) => ({ id: r.id, title: r.title, tiffin: r.subject, color: r.color, ...(r.cover ? { cover: `/play/${r.id}/assets/${r.cover}` } : {}) }));
}
