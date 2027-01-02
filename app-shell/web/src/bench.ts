/*
 * Mine on a wide window (Bench.tsx): one work of theirs lies framed on the bench and stays, and the shelf beside it goes by. Where everything
 * stands, and how long a work is rested on before it is laid there. No DOM.
 */

/** As wide as the work's own screen counts as big (sidework.ts seatOf). */
export const BIG = '(min-width: 1200px) and (min-aspect-ratio: 1001/1000)';
/** A work rested on is laid there after `rest`, over the last one in `swap`; its light on the wall takes `light`. */
export const BENCH = { rest: 110, swap: 260, light: 520 } as const;
/** The row the header stands in, and what the words under the frame take. */
const TOP = 96, UNDER = 340;
/** The widest the frame is, its part of the room, and its shape. */
const FRAME = { most: 720, part: .44, shape: 1.25 } as const;
/** How many works stand across the shelf: the first ones, and the earlier ones. */
const HANDS = 3, SMALL = 4;

export interface BenchAt { /** The window's height, by which its words and spaces grow. */ v: number; m: number; /** The way between bench and shelf. */ gap: number; w: number; h: number; /** The shelf: how wide, how many hands across, and how many small ones. */ shelf: number; hands: number; small: number }
export function benchOf(W: number, H: number): BenchAt {
  const v = Math.max(.72, Math.min(1.2, H / 900)), m = Math.round(Math.max(W < 1440 ? 40 : 64, (W - 1840) / 2)), gap = Math.round(Math.max(48, Math.min(96, 48 + (W - 1200) / 15)));
  const h = Math.round(Math.min(H - TOP - UNDER * v, Math.min(FRAME.most, (W - 2 * m - gap) * FRAME.part) / FRAME.shape)), w = Math.round(h * FRAME.shape);
  return { v, m, gap, w, h, shelf: W - 2 * m - gap - w, hands: HANDS, small: SMALL };
}
