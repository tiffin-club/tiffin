import { stepOf, type Drag } from './swipe.js';

/** The room the two arrows at the foot take, each a 40 px reach. */
export const ARROWS = 80;
/** A dot's reach is never narrower than this, nor wider than this, along the foot. */
export const PITCH_MIN = 8, PITCH_MAX = 24;

/**
 * How wide each dot's reach is, from the foot's width and how many pages there are; null where even the narrowest reach
 * does not fit (about 25 pages on a phone): the foot then says where the page sits as "n / N".
 */
export function pitchOf(width: number, count: number): number | null {
  const p = (width - ARROWS) / Math.max(1, count);
  return p < PITCH_MIN ? null : Math.min(PITCH_MAX, p);
}

/**
 * A sweep along the foot, on release: left goes on (+1), right goes back (-1), on every tab (the foot is the line of pages,
 * not a page: nothing follows the finger). The same 20% of the foot's width or 0.45 px/ms as a page turn (swipe.ts stepOf).
 */
export function footStep(m: Drag, width: number): 1 | -1 | 0 {
  return stepOf('x', m, width) ?? 0;
}
