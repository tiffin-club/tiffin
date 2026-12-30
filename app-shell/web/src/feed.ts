/*
 * The Lounge as a feed: works in rows under the header, the first the largest, and nothing of the app's over any of them.
 * One work plays at a time, the one the person has scrolled to; the rest are their pictures. DOM-free.
 */
import { stagedOf } from './inplace.js';

/** A work's picture on the scroller: from its top, how high. */
export type Spot = { top: number; height: number };

/** The rows of a feed: the works whose middles stand on one line. */
export function rowsOf(spots: readonly Spot[]): number[][] {
  const rows: number[][] = [];
  let mid = NaN;
  spots.forEach((s, i) => { const m = s.top + s.height / 2; if (Math.abs(m - mid) <= 2) rows[rows.length - 1]!.push(i); else { rows.push([i]); mid = m; } });
  return rows;
}

/** Which work of a row plays: each row's is one further along than the last, so every column has its turn. */
export const leadOf = (rows: readonly (readonly number[])[], r: number): number | undefined => { const row = rows[r]; return row?.[r % row.length]; };

/** How many of the works, from the first, stand above `to`: their pictures are asked for, and those further down only as they are come to. */
export const nearOf = (spots: readonly Spot[], to: number): number => { const i = spots.findIndex((s) => s.top >= to); return i < 0 ? spots.length : i; };

/** How much of a work must be in sight for it to be the one that plays. */
const IN_SIGHT = .6;

/** The row being looked at: of those in sight between `from` and `to`, the one nearest the middle; at the very top, the first. */
export function rowAt(spots: readonly Spot[], rows: readonly (readonly number[])[], from: number, to: number, top: boolean): number {
  if (top) return 0;
  const middle = (from + to) / 2;
  let best = 0, least = Infinity;
  rows.forEach((row, r) => {
    const s = spots[row[0]!]!, seen = Math.min(to, s.top + s.height) - Math.max(from, s.top), off = Math.abs(s.top + s.height / 2 - middle);
    // One taller than the screen is in sight when it fills it.
    const far = seen >= Math.min(s.height, to - from) * IN_SIGHT ? off : off + 1e6;
    if (far < least) { least = far; best = r; }
  });
  return best;
}

/** How far each work is from playing (inplace.ts): the row's own is on, the next two rows' are held after it, the one before last. */
export function stagesOf(rows: readonly (readonly number[])[], r: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const rel of [-1, 0, 1, 2]) { const i = leadOf(rows, r + rel); if (i !== undefined) out.set(i, stagedOf(0, rel, 'down')); }
  return out;
}

/** The screen a page is laid out on in a small card where the stage is wide: a phone's, as its picture is. */
const PHONE = { w: 390, h: 844 };

/**
 * How a page stands in its card: laid out on a whole screen and drawn small, from its top, so it is the page as it plays and
 * not one squeezed. The stage's own screen, which Focus then goes on with as it is; a small card of a wide stage, a phone's.
 */
export function drawnIn(card: { w: number; h: number }, stage: { w: number; h: number }, lead: boolean): { w: number; h: number; s: number; x: number } {
  const on = lead || stage.w < 720 ? stage : PHONE, s = Math.max(card.w / on.w, card.h / on.h);
  return { w: on.w, h: on.h, s, x: (card.w - on.w * s) / 2 };
}
