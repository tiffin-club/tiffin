/*
 * The home is one strip (owner 2026-12-19): Mine above, its cards big, then the Lounge as a shelf of small ones, newest
 * first. A card opens its page in Focus, and Focus goes along the strip in the same order (lineOf).
 */

/** Where a page stands on the strip. */
export type Shelf = 'mine' | 'lounge';

/** The strip's order, Mine then the Lounge, each page once: one the person keeps stands in Mine, not again in the Lounge. */
export function lineOf<P extends { id: string }>(mine: P[], lounge: P[]): P[] {
  const kept = new Set(mine.map((p) => p.id));
  return [...mine, ...lounge.filter((p) => !kept.has(p.id))];
}

/** The shelf a page of the line stands on. */
export const shelfOf = (mine: { id: string }[], id: string): Shelf => (mine.some((p) => p.id === id) ? 'mine' : 'lounge');

/** What this device last saw of each page's plays (`_`: when it first looked at all, so what was played before it is not news). */
export type Seen = Record<string, number>;
export const SEEN = 'tiffin.seen.used';

/** The seen marks this device keeps, begun now where it kept none. */
export function seenOf(kept: string | null, now = Date.now()): Seen {
  try { const s = JSON.parse(kept ?? 'null') as Seen | null; if (s && typeof s._ === 'number') return s; } catch { /* kept badly: begin again */ }
  return { _: now };
}

/** A page as the strip reads its plays (api.ts PageInfo). */
type Played = { id: string; used?: number };

/** Someone else played the person's page since they last opened it here: its card is lit. */
export const isNews = (p: Played, seen: Seen): boolean => (p.used ?? 0) > Math.max(seen._ ?? 0, seen[p.id] ?? 0);

/** Opened: what was played until now is seen. */
export const sawUsed = (seen: Seen, p: Played): Seen => (p.used ? { ...seen, [p.id]: p.used } : seen);

/**
 * The shelf the pill lights (owner 2026-12-19: it says where you are, it does not switch): Mine at the top, the Lounge once
 * its first row has come up past a third of the strip's height. `top` is the Lounge's top from the strip's top.
 */
export const shelfAt = (scrolled: number, top: number, height: number): Shelf => (scrolled > 0 && top < height / 3 ? 'lounge' : 'mine');
