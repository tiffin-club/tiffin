/*
 * Where a work leads out to (docs/INTERACTION_SPEC.md §0.6; owner 12-23: a page of theirs, played from its link, led on
 * Escape to the Lounge and somebody else's work). Opened from a shelf, it leads back to that shelf. Opened from none (a link,
 * a reload, the Profile's list), it leads to where it lives, and is in sight there. No DOM here.
 */

/** The face a work opened from no shelf lives on. */
export const homeOf = (w: { /** The person made it. */ own: boolean; /** The Lounge shows it. */ lounge: boolean; /** They keep it in Mine. */ kept: boolean }): 'mine' | 'lounge' =>
  w.own || (w.kept && !w.lounge) ? 'mine' : 'lounge';

/** The tiffin laid out that is none: what others sent. */
export const RECEIVED = 'received';

/**
 * What Mine shows for the work just left: its `cover`, brought into sight on the shelves, or in the one shelf laid out (`open`)
 * where what that row shows (`shelf`) ends before it; and over that, a tiffin of several has its chapters `laid` out. Null where Mine shows no such work.
 */
export function laidOn(work: { id: string; tr?: string }, covers: readonly { tr: string; count: number }[], received: readonly string[], rows: readonly (readonly [string, readonly string[]])[], shelf: (row: string) => number): { cover: string; laid?: true; open?: string } | null {
  const sent = received.includes(work.id), c = sent ? undefined : covers.find((x) => x.tr === work.tr);
  if (!sent && !c) return null;
  const cover = c?.tr ?? RECEIVED;
  if ((c?.count ?? received.length) > 1) return { cover, laid: true };
  const row = rows.find(([, keys]) => keys.includes(cover));
  return row && row[1].indexOf(cover) >= shelf(row[0]) ? { cover, open: row[0] } : { cover };
}
