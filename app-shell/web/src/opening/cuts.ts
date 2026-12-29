/*
 * The app opens on the objets of the sign-in, one after another on one spot, for as long as the Lounge's first work is on its
 * way (open.ts); and one stands in a card whose picture is late (waits.ts). When each has its turn, and what it does meanwhile. DOM-free.
 */
/** From the lightest to the darkest: going round is one fall of light and one rise, and nothing flashes. */
export const ROUND = ['jar', 'lamp', 'fan', 'sphere', 'clock', 'parasol'] as const;
/** How long each stands there (s): quicker, and at leisure where the wait is long. */
const HOLDS = [.50, .42, .36, .34, .34, .34, .34, .36, .42, .54, .80, 1.05];
/** One has been seen: from then on the work may take its place (s). */
export const SEE = .30;

/** So long after the first came (s): the how-manieth stands there, and since when. */
export function cutAt(t: number): { n: number; since: number } {
  let n = 0, from = 0;
  for (;;) { const hold = HOLDS[Math.min(n, HOLDS.length - 1)]!; if (t < from + hold) return { n, since: t - from }; from += hold; n++; }
}
/** How far to the side the eye is, in the room's own size: it goes along as somebody with a camera does, at one pace through every cut, and slows where one stands there for long. */
export const along = (since: number): number => .47 - .56 * Math.exp(-since * .75);

/** Quick off the mark, then settling. */
export const swish = (u: number): number => { u = Math.min(1, Math.max(0, u)); const a = .16, k = 3.6, m = a / 2 + (1 - a) / k; return u < a ? u * u / (2 * a) / m : (a / 2 + (1 - a) / k * (1 - (1 - (u - a) / (1 - a)) ** k)) / m; };

/** It does what it is for again after so long (s): a wait is alive, and quiet. */
const AGAIN = 5;
/** One that stands in a card, so long after it came (s): how much of it is there, how far it is in what it does, and whether that is still going on; where it is not, nothing needs to be drawn. */
export function waiting(t: number): { made: number; act: number; busy: boolean } {
  const ease = (x: number): number => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  if (t < AGAIN) return { made: ease(t / .32), act: .42 + .58 * (1 - (1 - Math.min(1, t / .95)) ** 3), busy: t < .95 };
  const a = t % AGAIN;
  return { made: 1, act: a < .5 ? 1 - .58 * ease(a / .5) : .42 + .58 * ease((a - .5) / 1), busy: a < 1.5 };
}
