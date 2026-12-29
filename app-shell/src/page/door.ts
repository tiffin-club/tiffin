/*
 * What opens and shuts with the Lounge (docs/SPIN-OFF-LINE.md "Who may make one", owner 2026-12-26). A work that goes to the
 * Lounge lets others make spin-offs of it from then on, unless its maker has said no; one that leaves it, and of which its maker
 * never said a word, lets nobody again. Where works do not go there by themselves, a new one an agent puts up is open from the
 * start to whoever has its link, unless it is kept back or holds something of somebody's own (2026-12-29, publishPage). `pages.remix_asked_at` says that they have said so themself: from then on it is only
 * theirs to turn. It is all kept on the original, whichever of its two ids is named. A work that was in the Lounge before this
 * is opened by its maker's own press and by nothing here: the door is passed once, on the way in.
 */
const ORIGINAL = '(SELECT COALESCE(copy_of, id) FROM pages WHERE id = ?1)';
const OUT = "lounge_at IS NULL AND NOT EXISTS (SELECT 1 FROM pages c WHERE c.copy_of = pages.id AND c.lounge_at IS NOT NULL)";
/** Their maker has said that new works open to nobody (`people.no_spins`): the door is not opened by itself. */
const SHUTS = 'EXISTS (SELECT 1 FROM people WHERE people.id = pages.made_by AND people.no_spins = 1)';
const UNSAID = "remix_asked_at IS NULL AND origin != 'journal'";

/** Before the work is put in the Lounge, or as a new one is given its link: open, where it was not there and its maker has said nothing. `where` is what else has to hold of the page named, `?1`. */
export const opens = (db: D1Database, id: string, where = ''): D1PreparedStatement =>
  db.prepare(`UPDATE pages SET remix_ok = 1 WHERE id = ${ORIGINAL} AND remix_ok = 0 AND ${UNSAID} AND ${OUT} AND NOT ${SHUTS} ${where}`).bind(id);

/** After the work is taken out of the Lounge: shut again, where it was open only for being there. */
export const shuts = (db: D1Database, id: string): D1PreparedStatement =>
  db.prepare(`UPDATE pages SET remix_ok = 0 WHERE id = ${ORIGINAL} AND remix_ok = 1 AND ${UNSAID} AND ${OUT}`).bind(id);

/** Whether others may make spin-offs of a work in the Lounge, or on its way there; null for one that is neither. */
export async function spinsAt(db: D1Database, id: string): Promise<boolean | null> {
  const r = await db.prepare(`SELECT remix_ok, remix_asked_at, ${SHUTS} AS shuts, (NOT (${OUT})) AS shown, (EXISTS (SELECT 1 FROM page_checks k WHERE k.page_id = pages.id AND k.lounge = 1) OR EXISTS (SELECT 1 FROM lounge_auto a WHERE a.page_id = pages.id AND (a.state = 'goes' OR (a.state = 'stopped' AND a.held IS NULL AND a.due_at > a.at)))) AS going FROM pages WHERE id = ${ORIGINAL}`)
    .bind(id).first<{ remix_ok: number; remix_asked_at: number | null; shuts: number; shown: number; going: number }>();
  if (!r || !(r.shown || r.going)) return null;
  return r.remix_ok === 1 || (!r.shown && r.remix_asked_at === null && !r.shuts);
}

/** Whether the maker has answered for this work, yes or no: it is theirs to turn from then on, and nobody asks them again. */
export const spinsAnswered = async (db: D1Database, id: string): Promise<boolean> =>
  (await db.prepare(`SELECT 1 AS yes FROM pages WHERE id = ${ORIGINAL} AND remix_asked_at IS NOT NULL`).bind(id).first()) !== null;

/** A person's own works that stand in the Lounge and were never opened, nor said a word of: those that were there before the Lounge opened a work by itself. */
const BEFORE = `made_by = ?1 AND place = ?2 AND origin != 'share' AND remix_ok = 0 AND ${UNSAID} AND NOT (${OUT}) AND deleted_at IS NULL AND disabled_at IS NULL`;

/** How many such works they have: the app shows one switch for all of them while there is any. */
export const leftOf = async (db: D1Database, person: string, place: string): Promise<number> =>
  (await db.prepare(`SELECT COUNT(*) AS n FROM pages WHERE ${BEFORE}`).bind(person, place).first<{ n: number }>())?.n ?? 0;

/** Their one press: all of them opened, as a work that goes to the Lounge now is. What it opened is answered, and given back shuts exactly that. */
export async function turnAll(db: D1Database, person: string, place: string, shut: unknown = null): Promise<string[]> {
  const ids = Array.isArray(shut) ? shut.filter((x) => typeof x === 'string') : null;
  const r = ids ? db.prepare(`UPDATE pages SET remix_ok = 0 WHERE made_by = ?1 AND place = ?2 AND remix_ok = 1 AND ${UNSAID} AND id IN (SELECT value FROM json_each(?3)) RETURNING id`).bind(person, place, JSON.stringify(ids))
    : db.prepare(`UPDATE pages SET remix_ok = 1 WHERE ${BEFORE} RETURNING id`).bind(person, place);
  return (await r.all<{ id: string }>()).results.map((x) => x.id);
}

/** Whether their new works open to spin-offs as they go to the Lounge, and their own word for it. */
export const spinsBy = async (db: D1Database, person: string): Promise<boolean> => (await db.prepare('SELECT no_spins FROM people WHERE id = ?').bind(person).first<{ no_spins: number }>())?.no_spins !== 1;
export const setSpinsBy = async (db: D1Database, person: string, on: boolean): Promise<void> => { await db.prepare('UPDATE people SET no_spins = ? WHERE id = ?').bind(on ? 0 : 1, person).run(); };
