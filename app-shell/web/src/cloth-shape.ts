/* The cloth's own numbers (cloth.ts): how it falls, how its hem hangs and when a pull lets it go up. No DOM. */
/** Down, up, and how much of a small window put away stays in sight. */
export const FALL = 560, LIFT = 440, SEEN = 28;
/** Pulled up this far, or this fast (px/s), it is let go up; short of both it comes back in BACK ms. */
const PULLED = 72, FAST = 500;
export const BACK = 320, SLOP = 8;

export type Kind = 'paste' | 'film' | 'song';
export type Screen = 'small' | 'mid' | 'side';
export interface Shape { H: number; B: number; S: number; N: number }
/** How far down its hem hangs at u, from -1 at the left to 1 at the right: it bows, and scallops between its ribs while it moves. */
export const hem = (u: number, o: Shape): number => { const a = ((((u * .5 + .5) * o.N) % 1) * 2) - 1; return o.H - o.B * u * u - o.S * (1 - a * a); };
/** It starts softly and lands without going past. */
export const swell = (t: number): number => (1 - (1 + 9 * t) * Math.exp(-9 * t)) / (1 - 10 * Math.exp(-9));
export const part = (x: number, a: number, b: number): number => Math.min(1, Math.max(0, (x - a) / (b - a)));
/** What a pull let go of does: `d` px from where it hangs (up is negative), `v` px/s. */
export const lifted = (d: number, v: number): boolean => d < -PULLED || v < -FAST;

/** How deep the hem bows at rest. */
export const restOf = (kind: Kind | null, s: Screen, W: number): number => (s === 'small' ? (kind === 'film' ? 0 : 14) : kind === 'paste' ? Math.round(W * .078) : kind === 'film' ? (s === 'side' ? 44 : 0) : 32);
