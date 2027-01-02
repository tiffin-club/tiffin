/*
 * Where a work leads out to (docs/INTERACTION_SPEC.md §0.6; owner 12-23: a page of theirs, played from its link, led on
 * Escape to the Lounge and somebody else's work). Opened from a shelf, it leads back to that shelf. Opened from none (a link,
 * a reload, the Profile's list), it leads to where it lives, and is in sight there. No DOM here.
 */

/** The face a work opened from no shelf lives on. */
export const homeOf = (w: { /** The person made it. */ own: boolean; /** The Lounge shows it. */ lounge: boolean; /** They keep it in Mine. */ kept: boolean }): 'mine' | 'lounge' =>
  w.own || (w.kept && !w.lounge) ? 'mine' : 'lounge';

/**
 * What Mine shows for the work just left: its `cover`, brought into sight on the shelves; over that, a tiffin of several has its chapters
 * `laid` out. One of `others` (Others.tsx) has its own place among them. Null where Mine shows no such work.
 */
export function laidOn(work: { id: string; tr?: string }, covers: readonly { tr: string; count: number }[], others: readonly string[]): { cover: string; laid?: true } | null {
  if (others.includes(work.id)) return { cover: work.id };
  const c = covers.find((x) => x.tr === work.tr);
  return c ? { cover: c.tr, ...(c.count > 1 ? { laid: true as const } : {}) } : null;
}
