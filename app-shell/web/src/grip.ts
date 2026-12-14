/**
 * The talk's grip, held: the sheet goes with the finger, and on letting go it settles on the nearest of its three rests,
 * folded, open (70% of the screen) or full, carried there by the hand's speed. `dy` is how far the finger went (px, + down),
 * `v` its speed on letting go (px per ms, + down), `h` the sheet's height when the finger came down.
 */
export type Rest = 'closed' | 'open' | 'full';

/** A flick this fast goes on to the next rest whatever the distance. */
const FLICK = .5;

export function restOf(dy: number, v: number, h: number, full: boolean): Rest {
  if (Math.abs(dy) < 6 && Math.abs(v) < FLICK) return 'closed';
  if (v < -FLICK || dy < -h * .25) return full ? 'open' : 'closed';
  if (v > FLICK || dy > 40) return 'full';
  return full ? 'full' : 'open';
}

/** Where the held sheet stands: pushed up it rides up with the finger; drawn down it grows by as much (never past the screen). */
export function heldOf(dy: number): { lift: number; grow: number } {
  return dy < 0 ? { lift: dy, grow: 0 } : { lift: 0, grow: dy };
}
