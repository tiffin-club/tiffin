/*
 * Where the sign-in's objets stand, and how they go by. They keep their places on one floor, in two rows, and whoever looks goes along
 * them sideways, as somebody with a camera does: all of them go by the same way, the near row at the pace of a walk, the far one slower
 * for being further off. One that has gone by on one side is lost in the dark there, and comes again on the other, in the other row.
 */
/** How they are looked at: `unit` points of the screen for one of the room's own size at the front, from so far off (`D`), so far down (`tilt`). */
export interface Frame extends Aisle { unit: number; D: number; tilt: number }
export interface Aisle { /** From one to the next in a row, in the room's own size. */ step: number; /** From the near row to the far one. */ deep: number; /** How large the far row is made. */ small: number }
export interface Spot { x: number; z: number; /** How large it is made. */ k: number; /** How far it is turned away. */ turn: number; /** How much of it the air takes. */ fog: number; /** How much of it is in the light: none where a row ends. */ there: number; /** How far one that folds is open: whole at the front. */ open: number }

/** So many of them, half in each row; a row ends so many steps to either side. */
export const SIX = 6, END = SIX / 4;
const cl = (v: number): number => Math.min(1, Math.max(0, v)), soft = (v: number): number => { v = cl(v); return v * v * (3 - 2 * v); };

/** So many steps from the front, the shorter way: right of it, or left. */
export const off = (d: number, n = SIX): number => { d = ((d % n) + n) % n; return d > n / 2 ? d - n : d; };
/** It stands in the far row. */
export const far = (d: number): boolean => Math.abs(off(d)) > END;

/** All six in a screen so wide, with so much room over the words: each with air round it, and none cut by the edge. */
export function frame(W: number, room: number, wide: boolean): Frame {
  const unit = Math.min(room * (wide ? .45 : .35), W * (wide ? .23 : .39));
  return wide ? { unit, D: 6.4, tilt: .35, step: Math.min(2.86, W / unit * .346), deep: 4.8, small: .84 } : { unit, D: 5.2, tilt: .53, step: W / unit * .345, deep: 6.2, small: .70 };
}
/** Of one of the room's own size, how far its feet stand out before its place, towards whoever looks. */
const FEET = .40;
/** How far under its place the feet of the front one are seen (points of the screen). */
export const feet = ({ unit, D, tilt }: Frame): number => FEET * Math.sin(tilt) * unit * D / (D - FEET * Math.cos(tilt));
/**
 * Where the eye is when it looks down so far: `D` off, at the floor so far before (`z`) the place of the front one. As it goes up it goes
 * back, as a crane does, so that those at the sides never grow out of the screen, nor the feet of the front one down into the words.
 */
export function eyeAt({ D, tilt, deep }: Frame, t: number): { D: number; z: number } {
  if (t <= tilt) return { D, z: 0 };
  const z = FEET * (1 - Math.sin(tilt) / Math.sin(t));
  return { D: D + 1.15 * (Math.sin(t) - Math.sin(tilt)) + .25 * deep * (Math.cos(tilt) - Math.cos(t)) - z * Math.cos(t), z };
}
/** The eye goes as low as this: just over the floor. */
export const LOW = .07;
/** And so high that the furthest of them still stands whole under the top of the room: `over`, how far that is above the feet of the front one (points of the screen). */
export function high(f: Frame, over: number): number {
  const { unit, D, deep, small } = f, top = small * 1.15;
  const tall = (t: number): number => { const e = eyeAt(f, t); return ((deep + e.z) * Math.sin(t) + top * Math.cos(t)) * unit * D / (e.D + (deep + e.z) * Math.cos(t) - top * Math.sin(t)); };
  let t = f.tilt;
  while (t < .95 && tall(t + .01) < over) t += .01;
  return t;
}

/** The place of the one that is so many steps from the front. */
export function spot(d: number, { step, deep, small }: Aisle): Spot {
  d = off(d);
  const back = Math.abs(d) > END, e = back ? d - Math.sign(d) * SIX / 2 : d, u = Math.abs(e), side = Math.sign(e), aside = soft(u), past = Math.max(0, u - 1);
  // The rows bow a little away from each other's ends, so that no one stands right behind another; past its last place each goes by quicker, as what is close to the eye does.
  return {
    x: side * step * (u + 2 * past * past), z: -deep * (back ? 1 - .25 * aside : .25 * aside),
    k: back ? small : 1 - (1 - small) * .5 * aside, turn: side * .10 * u, fog: back ? .36 - .10 * aside : .07 * aside, there: 1 - soft((u - 1.1) / (END - .04 - 1.1)), open: 1 - .56 * soft(Math.abs(d)),
  };
}
