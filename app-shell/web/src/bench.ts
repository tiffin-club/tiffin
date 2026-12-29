/*
 * Mine on a wide window (Bench.tsx): one work of theirs lies framed on the bench and stays, and the shelf beside it goes by. Where everything
 * stands, and how long a work is rested on before it is laid there. No DOM.
 */

/** As wide as the work's own screen counts as big (sidework.ts seatOf). */
export const BIG = '(min-width: 1200px) and (min-aspect-ratio: 1001/1000)';
/** A work rested on is laid there after `rest`, over the last one in `swap`; its light on the wall takes `light`. */
export const BENCH = { rest: 110, swap: 260, light: 520 } as const;
/** The row the header stands in, the way between bench and shelf, and what the words under the frame take. */
const TOP = 96, GAP = 48, UNDER = 300;

export interface BenchAt { /** The window's height, by which its words and spaces grow. */ v: number; m: number; w: number; h: number; /** The shelf: how wide, how many hands across, and how many small ones. */ shelf: number; hands: number; small: number }
export function benchOf(W: number, H: number, /** The only one there is: the bench is all. */ lone = false): BenchAt {
  const v = Math.max(.72, Math.min(1.2, H / 900)), m = Math.round(Math.max(40, (W - 1840) / 2)), least = Math.round(420 * v);
  const h = Math.min(H - Math.round(TOP + UNDER * v), Math.round((W - 2 * m - GAP - least) / 1.6)), w = lone ? W - 2 * m : Math.round(h * 1.6), shelf = lone ? least : W - 2 * m - GAP - w;
  const hands = Math.max(3, Math.floor((shelf + 16) / (168 * v + 16)));
  return { v, m, w, h, shelf, hands, small: Math.round(hands * 5 / 3) };
}
