/*
 * A name longer than the picked band moves inside it (owner 12-10): the band keeps the rail's size and no name is cut
 * or refused. No page globals here, so the worker's typecheck can read it through its test.
 */

/** The width the picked band shows of a name, in px: its 220px less the hidden letter (18) and the padding (18). */
export const FIT = 184;
/** How fast a name moves, in px a second: slow enough to read. */
const PACE = 32;
/** How long it rests at each end, in ms, so its start and its end can be read. */
const REST = 1200;

/** How far a name of this width moves, and how long one way takes; null when it fits. */
export function runOf(width: number): { by: number; ms: number } | null {
  const over = Math.ceil(width - FIT);
  return over > 0 ? { by: -over, ms: Math.round((over / PACE) * 1000) + 2 * REST } : null;
}
