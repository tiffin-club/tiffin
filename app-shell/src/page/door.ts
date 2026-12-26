/*
 * What opens and shuts with the Lounge (docs/SPIN-OFF-LINE.md "Who may make one", owner 2026-12-26). A work that goes to the
 * Lounge lets others make spin-offs of it from then on, unless its maker has said no; one that leaves it, and of which its maker
 * never said a word, lets nobody again. `pages.remix_asked_at` says that they have said so themself: from then on it is only
 * theirs to turn. It is all kept on the original, whichever of its two ids is named. A work that was in the Lounge before this
 * is opened by its maker's own press and by nothing here: the door is passed once, on the way in.
 */
const ORIGINAL = '(SELECT COALESCE(copy_of, id) FROM pages WHERE id = ?1)';
const OUT = "lounge_at IS NULL AND NOT EXISTS (SELECT 1 FROM pages c WHERE c.copy_of = pages.id AND c.lounge_at IS NOT NULL)";
const UNSAID = "remix_asked_at IS NULL AND origin != 'journal'";

/** Before the work is put in the Lounge: open, where it was not there and its maker has said nothing. `where` is what else has to hold of the page named, `?1`. */
export const opens = (db: D1Database, id: string, where = ''): D1PreparedStatement =>
  db.prepare(`UPDATE pages SET remix_ok = 1 WHERE id = ${ORIGINAL} AND remix_ok = 0 AND ${UNSAID} AND ${OUT} ${where}`).bind(id);

/** After the work is taken out of the Lounge: shut again, where it was open only for being there. */
export const shuts = (db: D1Database, id: string): D1PreparedStatement =>
  db.prepare(`UPDATE pages SET remix_ok = 0 WHERE id = ${ORIGINAL} AND remix_ok = 1 AND ${UNSAID} AND ${OUT}`).bind(id);

/** Whether others may make spin-offs of a work in the Lounge, or on its way there; null for one that is neither. */
export async function spinsAt(db: D1Database, id: string): Promise<boolean | null> {
  const r = await db.prepare(`SELECT remix_ok, remix_asked_at, (NOT (${OUT})) AS shown, EXISTS (SELECT 1 FROM page_checks k WHERE k.page_id = pages.id AND k.lounge = 1) AS going FROM pages WHERE id = ${ORIGINAL}`)
    .bind(id).first<{ remix_ok: number; remix_asked_at: number | null; shown: number; going: number }>();
  if (!r || !(r.shown || r.going)) return null;
  return r.remix_ok === 1 || (!r.shown && r.remix_asked_at === null);
}
