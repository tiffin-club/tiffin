/**
 * The ring round a card (Reach.tsx) goes round it on the floor the card stands on: five, so that whichever is at the front, one is on
 * each side and the other two are out of sight behind the card, and none is ever cut by its edge as they stand. All are as large as
 * they are; only how far off they are makes them larger or smaller. `D` is how far the eye is from the middle, `tilt` how much it
 * looks down (and the card leans back to face it), `R` and `Z` how far from the middle they go to the side and to the front, `w` and
 * `h` the card, `drop` how much lower the feet of the front one stand and `side` how far out the sides reach, on the screen, for each
 * of the card's own pixels.
 */
export const ROUND = ['fan', 'sphere', 'jar', 'lamp', 'clock'] as const;
/** So many steps from the front, either way round, and the card hides it whole. */
export const HIDDEN = 1.98;
export const STAND = { D: 6.5, tilt: .56, R: 1.97, Z: 2.2, w: 2.8, h: 2.8 * 300 / 208, drop: 2.08, side: 3.04 };

/** How far the eye that sees it goes to either side, down and up from there (rad): the front one never over the card nor on the words, the two behind it never seen. */
export const EYE = { side: .08, down: .06, up: .16 };

/**
 * Where the one so many steps from the front stands on that floor, and how far it is turned away. The way round is a square's with its
 * corners well rounded: wide of the card's own corners, so that nothing goes over it in front or through it at its edge, and close behind it,
 * where the card is to hide it whole.
 */
export function placed(d: number): { x: number; z: number; turn: number } {
  const n = ROUND.length, off = ((d % n) + n * 1.5) % n - n / 2, far = Math.max(0, Math.abs(off) - 1.4) / (n / 2 - 1.4);
  const a = Math.abs(off) / n * 2 * Math.PI + .27 * Math.sin(Math.PI * far) ** 2, s = Math.sin(a), c = Math.cos(a), e = 2.5;
  const r = ((s / STAND.R) ** e + (Math.abs(c) / STAND.Z) ** e) ** (-1 / e);
  return { x: Math.sign(off) * r * s, z: r * c, turn: Math.sign(off) * s * .14 };
}
/** How far the fan is open there: whole at the front, and folded before it comes by the card. */
export const opened = (d: number): number => { const u = Math.min(1, Math.max(0, (Math.cos(d / ROUND.length * 2 * Math.PI) - .80) / .18)); return .15 + .85 * u * u * (3 - 2 * u); };
