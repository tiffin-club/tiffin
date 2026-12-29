import { SPRINGS, type Way, way } from './motion.js';

/*
 * The filter's pictures under a finger, in numbers alone. They go under one frame that stays where it is: each holds on a little there and is
 * large there, the ones beside it make room, and let go they land on one. Places are counted in pictures; five or more go round without end.
 */
export const LENS = { pitch: 72, big: 1.4, wide: 14, near: .62, stick: 2.2, throw: .16, far: 3, hold: 90, tick: 4, give: 90, cling: 14, ms: 600 };
/** Where the pictures stand for a finger at `q`: they stay by the nearest place as long as they can. */
export const magnet = (q: number): number => { const n = Math.round(q), f = q - n; return n + Math.sign(f) * .5 * (2 * Math.abs(f)) ** LENS.stick; };
export const goesRound = (n: number): boolean => n > 4;
/** How far picture `i` of `n` stands from the frame at `p`, the short way round. */
export const apart = (i: number, p: number, n: number): number => { const d = i - p; return goesRound(n) ? d - Math.round(d / n) * n : d; };
/** Which picture is in the frame at `p`. */
export const under = (p: number, n: number): number => { const i = Math.round(p); return goesRound(n) ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)); };
/** Past the last of a short row it gives like a rubber band, never by more than `give` px. */
export const held = (q: number, n: number): number => { const past = goesRound(n) ? 0 : q < 0 ? q : q > n - 1 ? q - n + 1 : 0, px = Math.abs(past) * LENS.pitch; return past ? (past < 0 ? 0 : n - 1) + Math.sign(past) * (1 - 1 / ((px * .55) / LENS.give + 1)) * LENS.give / LENS.pitch : magnet(q); };
/** Where it lands, let go at `q` with `v` pictures a second: three on at most. */
export const lands = (q: number, v: number, n: number): number => { const to = Math.round(q + Math.max(-LENS.far, Math.min(LENS.far, v * LENS.throw))); return goesRound(n) ? to : under(to, n); };
export const rolls = (from: number, to: number, v: number): Way => way(from, to, SPRINGS.lens, v);
/** How a picture `d` places from the frame looks. */
export function tile(d: number, n: number): { x: number; scale: number; near: number; seen: number } {
  const near = Math.exp(-((d / LENS.near) ** 2)); return { x: d * LENS.pitch + Math.max(-1, Math.min(1, d)) * LENS.wide, scale: 1 + (LENS.big - 1) * near, near, seen: goesRound(n) ? Math.max(0, Math.min(1, (n / 2 - Math.abs(d)) / .7)) : 1 };
}
/** The frame is pulled along a little as one goes out and the next comes in. */
export function frame(p: number): { x: number; w: number; h: number } { const c = Math.sin(2 * Math.PI * (p - Math.round(p))), a = Math.abs(c); return { x: -c * LENS.cling, w: 1 + a * .08, h: 1 - a * .05 }; }
