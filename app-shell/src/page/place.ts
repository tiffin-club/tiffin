/*
 * Two Workers share staging's D1 and R2 (staging.tiffin.club and hermes.tiffin.club, docs/HOST-TOPOLOGY.md), and the same
 * Google account is the same person on both. What is made in one place is not there in the other: every way in from
 * outside (an HTTP route, a tool call, a Hermes seat) reads a page or a tiffin with its own place, and one of another
 * place is answered exactly as an id that never was, so nobody learns it is there.
 *
 * Work tiffin does on its own (staging's clock keeping tiffins of every place) says so by passing ANY_PLACE. The place is
 * an argument every reader must be given: a caller that forgets it does not compile, instead of reading everything.
 */

/** Where this Worker makes, plays and lists: '' for the database's own host (production, staging), 'hermes' for Hermes. */
export const placeOf = (env: { PLACE?: string }): string => env.PLACE ?? '';

/** Trusted work inside tiffin, whatever the place: never passed for a request from outside. */
export const ANY_PLACE = null;
/** One place, or every place. In SQL: `place = COALESCE(?, place)`. */
export type InPlace = string | typeof ANY_PLACE;

/** Whether a page was made in another place on this database. An id that never was is not elsewhere: it is nowhere. */
export async function elsewhere(db: D1Database, id: unknown, place: string): Promise<boolean> {
  const row = typeof id === 'string' && id ? await db.prepare('SELECT place FROM pages WHERE id = ?').bind(id).first<{ place: string }>() : null;
  return row !== null && row.place !== place;
}
