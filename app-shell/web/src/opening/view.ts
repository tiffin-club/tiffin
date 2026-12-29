import { V, type M4, type Thing, type V3 } from './draw.js';
import { cl, sm, type Made } from './objets.js';
import type { ROUND } from './cuts.js';

/*
 * How one objet is seen by itself: from a little above, its foot at one point of the picture, as large as asked for. The app's
 * opening (open.ts) and a card whose picture is late (waits.ts) look at it alike.
 */
/** Where an objet stands: the middle of its foot, and how many points of the screen one of its own size is. */
export interface Spot { x: number; y: number; u: number }
const D = 6.4, TILT = .15, C = Math.cos(TILT), S = Math.sin(TILT);
/** So large each is drawn that all of them fill the same place. */
const SIZE: Record<(typeof ROUND)[number], number> = { jar: 1.08, lamp: 1.07, fan: 1.14, sphere: .89, clock: 1.11, parasol: 1.04 };
/** In a picture W by H: the eye, so far to the side, looks straight ahead, and what stands there goes by the other way. */
export function eyeOn({ x, y, u }: Spot, side: number, W: number, H: number): { eye: V3; vp: M4 } {
  const F = u * D, n = 1, r = 24;
  return { eye: [side, S * D, C * D], vp: V.mul([2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, 1 - 2 * x / W, 2 * y / H - 1, -(r + n) / (r - n), -1, 0, 0, -2 * r * n / (r - n), 0], [1, 0, 0, 0, 0, C, S, 0, 0, -S, C, 0, -side, 0, -D, 1]) };
}
/** One of them as it stands there, seen from so far to the side: its how-manieth look, how much of it is there (`made`), and how far it is in what it does (`act`). */
export function standing(kind: (typeof ROUND)[number], o: Made, at: { look: number; made: number; act: number; side: number; t: number }): Thing {
  const on = o.lampAt ? sm(cl(at.act * 1.4 - .2)) : 0;
  return {
    M: V.size(SIZE[kind]), R: V.all(V.rz(-(o.lean ?? 0)), V.ry(o.face * .55 - at.side * .8), V.size(o.size ?? 1)), fog: 0, made: at.made, foot: o.foot, glow: on,
    lamp: o.lampAt ? [...o.lampAt, on * 2.2] : null, ...(o.warm ? { warm: o.warm } : {}), parts: o.parts(at.look, { now: new Date(), act: at.act, grow: 1, t: at.t }),
  };
}
