/*
 * The player's small window (Player.tsx; owner 2026-12-20: "유튜브 앱인앱"): where it goes when it is let go, and when it is tucked
 * away at a side (owner 2026-12-26: "슬라이드는 끄는 게 아니라 옆에다가 보관해 두듯이"). No DOM here.
 */
import { FLICK } from './sheet.js';
import { SEEN, type Kind, type Screen } from './cloth-shape.js';

export type Corner = 'tl' | 'tr' | 'bl' | 'br';
/** The corner nearest where the window was let go. */
export const cornerOf = (cx: number, cy: number, w: number, h: number): Corner => `${cy < h / 2 ? 't' : 'b'}${cx < w / 2 ? 'l' : 'r'}` as Corner;
export type Side = 'l' | 'r';
/** How much of the window must be past the screen's side, let go there, to be tucked away at it; a flick (sheet.ts) toward a side it already reaches past does too. */
export const TUCK = 0.45;
/** How far a tucked window is pulled in, in px, to come back out; a flick in does too. */
export const PULL = 24;
/** The side a window let go at this box is tucked at, or null where it stands in a corner. `v` is its speed (px/ms, right is positive); `was`, the side it was tucked at as the finger took it, and how far the finger has gone since. */
export function tuckOf(box: { left: number; right: number; width: number }, w: number, v: number, was: { side: Side; dx: number } | null = null): Side | null {
  const l = -box.left / Math.max(1, box.width), r = (box.right - w) / Math.max(1, box.width), side: Side = l > r ? 'l' : 'r', out = side === 'l' ? -1 : 1;
  if (was?.side === side) return -out * was.dx > PULL || -out * v > FLICK ? null : side;
  return Math.max(l, r) > TUCK || (Math.max(l, r) > 0 && out * v > FLICK) ? side : null;
}
/** A press on what is under the curtain that closes it: still, and shorter than a hold. The bridge's 'under' holds the same numbers. */
export const stillPress = (ms: number, dx: number, dy: number): boolean => ms < 500 && Math.abs(dx) <= 10 && Math.abs(dy) <= 10;
/** Two taps on the small window this close together are a double tap (owner 2026-12-21): it turns wide or back. One tap alone waits this long, then grows the curtain back. */
export const DOUBLE_MS = 260;
export const isDouble = (last: number, now: number): boolean => now - last < DOUBLE_MS;

/** A box on the screen: where, how large, how far turned (degrees) and how round. */
export type Rect = [x: number, y: number, w: number, h: number, a: number, r: number];
export interface Place { W: number; H: number; on: Screen; /** A wide screen, from 1200 px. */ big: boolean; /** What the phone keeps for itself above, and what the keyboard covers below. */ safe: number; keys: number }
const M = 12;
/** Where it hangs on the cloth, and how far down that takes the cloth. A film is as wide as a phone and ends where the hem ends; a song is `h` px tall, with the cloth round it. */
export function hangs(z: Place, kind: Kind, h: number): { r: Rect; H: number } {
  const side = z.on === 'side', top = side ? 0 : z.safe;
  if (kind === 'song') { const w = Math.min(z.W - 2 * (z.on === 'small' ? 20 : 24), 640), y = side ? 32 : top + 8; return { r: [(z.W - w) / 2, y, w, h, 0, 16], H: y + h + 32 }; }
  const w = side ? Math.round(Math.min(z.W - 160, 960, z.H * .56 * 16 / 9)) : z.W, tall = Math.round(w * 9 / 16), y = side ? 28 : top;
  return { r: [(z.W - w) / 2, y, w, tall, 0, side ? 16 : 0], H: y + tall + (side ? 60 : 0) };
}
/** The small window in its corner, clear of the buttons at the top and the row at the foot; wide, a phone's width less its margins; put away, only its edge in sight. */
export function small(z: Place, kind: Kind, h: number, at: { corner: Corner; wide: boolean; tuck: boolean }): Rect {
  const song = kind === 'song', w = song ? Math.min(272, z.W - 2 * M) : at.wide ? Math.min(z.W - 2 * M, 480) : z.on === 'small' ? 176 : z.big ? 320 : 240, tall = song ? h : Math.round(w * 9 / 16);
  const top = (z.on === 'side' ? 28 : z.safe) + (z.big ? 56 : 48) + M, low = (z.keys ? z.H - z.keys - M : z.H - (z.on === 'side' ? 28 : 84 + M)) - tall, left = at.corner[1] === 'l';
  return [at.tuck ? (left ? SEEN - w : z.W - SEEN) : left ? M : z.W - w - M, at.corner[0] === 'b' ? low : Math.min(top, low), w, tall, 0, song ? 20 : 16];
}
/** Over the whole screen: on a phone held upright it lies on its side. */
export function whole(z: Place): Rect {
  const lies = z.H > z.W, [W, H] = lies ? [z.H, z.W] : [z.W, z.H], w = Math.min(W, H * 16 / 9), h = w * 9 / 16;
  return [(z.W - w) / 2, (z.H - h) / 2, w, h, lies ? 90 : 0, 0];
}

/** Where a film goes that was pulled by `d` px and let go at `v` px/s, down and fast being more of it: over the whole screen, into its small window, or back where it was (null). Over the whole screen, either way leaves it. */
export const pulledTo = (d: number, v: number, full: boolean): 'full' | 'small' | 'down' | null =>
  (full ? (Math.abs(d) > 60 || Math.abs(v) > 450 ? 'down' : null) : d > 56 || v > 400 ? 'full' : d < -70 || v < -450 ? 'small' : null);
