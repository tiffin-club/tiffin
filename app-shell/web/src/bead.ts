import { SPRINGS, type Way, way } from './motion.js';

/*
 * The bead that marks one of a row, in numbers alone. Its two ends are two springs: the one on the side it goes to leaves first, the other
 * follows, so it is drawn long and thin between two places and is one place wide again where it lands. Pressed on the way, both ends go on
 * from where they are at the speed they have.
 */
export interface Bead { left: Way; right: Way; to: number; from: number }
export const BEAD = { ms: 460, thin: .16, by: .22 };
const still = (at: number): Way => ({ at: () => at, speed: () => 0 });
export const beadAt = (n: number): Bead => ({ left: still(n), right: still(n), to: n, from: 0 });
/** On to place `n`, at `now` ms. */
export function beadTo(n: number, was: Bead, now: number): Bead {
  const t = now - was.from, [a, b] = [was.left.at(t), was.right.at(t)], on = n > (a + b) / 2;
  return { left: way(a, n, on ? SPRINGS.trail : SPRINGS.lead, was.left.speed(t)), right: way(b, n, on ? SPRINGS.lead : SPRINGS.trail, was.right.speed(t)), to: n, from: now };
}
/** Where it stands, in places, and how much of its height is left. */
export function beadShape(b: Bead, ms: number): { x: number; wide: number; tall: number } { const l = b.left.at(ms), r = b.right.at(ms), wide = 1 + Math.abs(r - l); return { x: Math.min(l, r), wide, tall: 1 - Math.min(BEAD.thin, (wide - 1) * BEAD.by) }; }
/** What draws it in a row of `n` places. */
export const beadLook = ({ x, wide, tall }: { x: number; wide: number; tall: number }, n: number): { left: string; width: string; transform: string } => ({ left: `calc(4px + (100% - 8px) * ${(x / n).toFixed(5)})`, width: `calc((100% - 8px) * ${(wide / n).toFixed(5)})`, transform: `scaleY(${tall.toFixed(4)})` });
