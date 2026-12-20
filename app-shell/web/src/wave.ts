/*
 * The quick tap's pressure wave (owner 2026-12-20: "클릭한 곳에서 멀리까지 임팩트가 느껴지도록"). From the finger a heavy
 * wave runs out to the card's far corner: the work's own picture bends under it as it passes, the whole work gives a little
 * and comes back, the rail's icons come up as the wave reaches each, and the three beats land on the wave (feeling.ts).
 * No DOM here: Strip.tsx and Rail.tsx draw it.
 */

/** The wave's whole way, tap to the far corner. */
export const WAVE_MS = 640;
/** Its easing, in CSS and here alike: fast from the finger, heavy as it reaches the edge (ease-out cubic). */
export const WAVE_EASE = 'cubic-bezier(.33, 1, .68, 1)';
/** How far the wave has gone, 0 to 1, at a share t of its time. */
export const waveAt = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
/** When the wave reaches a share d of its way, as a share of its time (waveAt's inverse). */
export const reachAt = (d: number): number => 1 - Math.cbrt(1 - Math.min(1, Math.max(0, d)));

/** The wave's reach from a point in a box: to the box's farthest corner. */
export const reachOf = (x: number, y: number, w: number, h: number): number =>
  Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));

/** Where a tap was on the screen, and how far its wave goes: what the rail needs to rise in the wave's order. */
export type Tap = { x: number; y: number; reach: number; t0: number };

/** How long after the tap the wave reaches a point (ms), never past its end. */
export const arriveMs = (tap: Pick<Tap, 'x' | 'y' | 'reach'>, x: number, y: number): number =>
  Math.round(WAVE_MS * reachAt(Math.hypot(x - tap.x, y - tap.y) / Math.max(1, tap.reach)));
