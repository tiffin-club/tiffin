/*
 * The tiffin at the curtain's top as the Dynamic Island's own capsule (spec 12-13): its reel, kept apart so it can be
 * held by tests (tests/island.test.ts). Island.tsx draws it on the birth-date wheel's ratchet (Wheels.tsx).
 */

/** The Dynamic Island's width on the iPhones that have one, in CSS pixels: the pill and its capsule are this wide. */
export const ISLAND = 126;

/**
 * How wide the capsule swells when it opens (owner 12-14): the reel is wider than the pill on both sides, as the island
 * itself swells, while the phone's own pill stays where it is — a narrower box under it read as a separate black card.
 */
export const REEL = 208;

/** The reel: the tiffins in the rail's order, then a new one; it starts on the tiffin shown. */
export function reelOf(names: readonly string[], shown: string | null, ko: boolean): { items: string[]; start: number } {
  return { items: [...names, ko ? '+ 새 티핀' : '+ New tiffin'], start: Math.max(0, shown === null ? 0 : names.indexOf(shown)) };
}

/** Where a roll comes to rest: the tiffin to turn Mine to. Not on mounting (no hand), and never the new tiffin's row. */
export const landed = (i: number, names: readonly string[], hand: boolean): string | null => (hand ? names[i] ?? null : null);

/** A row tapped: its tiffin, or the new one. */
export const tapped = (i: number, names: readonly string[]): { tiffin: string } | { fresh: true } => (i < names.length ? { tiffin: names[i]! } : { fresh: true });
