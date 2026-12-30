/*
 * How a work's rail comes up for the tap that called it: its icons in the order of their distance from the finger, all within a tenth of a second.
 * No DOM here: the numbers the rail and the tests share.
 */

/** Where a tap was on the screen: what the rail needs to rise in the ripple's order. */
export type Tap = { x: number; y: number };

/** From the rail's first icon to its last, in ms, wherever the tap was. */
export const RAIL_SPREAD = 100;

/** How long a card's rail takes to go, with its caption and shade (styles.css, 220ms): about as long as it took to come. */
export const RAIL_OUT_MS = 220;

/** When each of the rail's parts rises, ms after the tap: the nearest to the finger at once, the farthest RAIL_SPREAD later. Waiting
 *  for the crest itself (until 12-23) left the rail's glass empty for up to 1.4 s, and it read as loading. */
export function risesOf(tap: Tap, parts: readonly Tap[]): number[] {
  const far = parts.map((p) => Math.hypot(p.x - tap.x, p.y - tap.y)), near = Math.min(...far), span = Math.max(...far) - near;
  return far.map((d) => (span > 0 ? Math.round(((d - near) / span) * RAIL_SPREAD) : 0));
}
