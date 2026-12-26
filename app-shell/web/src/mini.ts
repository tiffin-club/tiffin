/*
 * The player's small window (Player.tsx; owner 2026-12-20: "유튜브 앱인앱"): where it goes when it is let go, and when it is tucked
 * away at a side (owner 2026-12-26: "슬라이드는 끄는 게 아니라 옆에다가 보관해 두듯이"). No DOM here.
 */
import { FLICK, released } from './sheet.js';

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
/** How long the curtain takes to close, the app rising with it (styles.css `.scene` under `data-player`). */
export const LIFT_MS = 360;
/** When the small window starts out: the way up eases to its end, and by now all but a pixel of the curtain has gone. */
export const OUT_AT = 240;
/** A press on what is under the curtain that closes it: still, and shorter than a hold. The bridge's 'under' holds the same numbers. */
export const stillPress = (ms: number, dx: number, dy: number): boolean => ms < 500 && Math.abs(dx) <= 10 && Math.abs(dy) <= 10;
/**
 * Whether a touch let go on the curtain's foot shrinks the curtain (owner 2026-12-21: "touching the bottom joint"): a tap,
 * or a pull up quick or long enough, by the sheets' numbers (sheet.ts) turned upward. `dy` and `v` are negative going up.
 */
export const footShrinks = (dy: number, v: number, h: number, moved: boolean): boolean => !moved || released(-dy, -v, h) === 'close';
/** Two taps on the small window this close together are a double tap (owner 2026-12-21): it turns wide or back. One tap alone waits this long, then grows the curtain back. */
export const DOUBLE_MS = 260;
export const isDouble = (last: number, now: number): boolean => now - last < DOUBLE_MS;
