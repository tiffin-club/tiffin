/**
 * Round a card (Reach.tsx) the ring is a circle on the floor the card stands on: five, so that whichever is at the front, one is on
 * each side and the other two are out of sight behind the card, and none is ever cut by its edge as they stand. All are as large as
 * they are; only how far off they are makes them larger or smaller. `D` is how far the eye is from the middle, `tilt` how much it
 * looks down (and the card leans back to face it), `R` the circle, `w` and `h` the card, `drop` how much lower the front one stands
 * and `side` how far out the sides reach, on the screen, for each of the card's own pixels.
 */
export const ROUND = ['fan', 'sphere', 'jar', 'lamp', 'clock'] as const;
export const STAND = { D: 6.5, tilt: .56, R: 2, w: 2.8, h: 2.8 * 300 / 208, drop: 1.44, side: 2.84 };

/**
 * Where the one so many steps from the front stands on that floor, and how far it is turned away. Between the front and a side it goes
 * wide of the card, so that it passes the corner and never over it; those behind keep a little closer, so that the card hides them whole.
 */
export function placed(d: number): { x: number; z: number; turn: number } {
  const n = ROUND.length, off = Math.abs(((d % n) + n * 1.5) % n - n / 2), a = d / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
  const r = STAND.R * (1 + (off < 1 ? .16 * Math.sin(Math.PI * off) ** 2 : 0));
  return { x: r * s * (1 - .2 * Math.max(0, -c)), z: r * c, turn: s * .14 };
}
/** How far the fan is open there: whole at the front, and folding before it comes by the card. */
export const opened = (d: number): number => { const u = Math.min(1, Math.max(0, (Math.cos(d / ROUND.length * 2 * Math.PI) - .5) / .46)); return .15 + .85 * u * u * (3 - 2 * u); };
