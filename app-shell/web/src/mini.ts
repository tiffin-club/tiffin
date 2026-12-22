/*
 * The player's small window (Player.tsx; owner 2026-12-20: "유튜브 앱인앱"): where it goes when it is let go, and when a throw
 * ends it. No DOM here.
 */
import { released } from './sheet.js';

export type Corner = 'tl' | 'tr' | 'bl' | 'br';
/** How much of the window must be past the screen's side, let go there, to end it. */
export const THROW = 0.45;
/** The corner nearest where the window was let go. */
export const cornerOf = (cx: number, cy: number, w: number, h: number): Corner => `${cy < h / 2 ? 't' : 'b'}${cx < w / 2 ? 'l' : 'r'}` as Corner;
/** Whether a window let go at this box is thrown off the screen: more than THROW of it past a side. */
export const thrownOff = (box: { left: number; right: number; width: number }, w: number): boolean => Math.max(0, -box.left, box.right - w) / Math.max(1, box.width) > THROW;
/**
 * Whether a touch let go on the curtain's foot shrinks the curtain (owner 2026-12-21: "touching the bottom joint"): a tap,
 * or a pull up quick or long enough, by the sheets' numbers (sheet.ts) turned upward. `dy` and `v` are negative going up.
 */
export const footShrinks = (dy: number, v: number, h: number, moved: boolean): boolean => !moved || released(-dy, -v, h) === 'close';
/** Two taps on the small window this close together are a double tap (owner 2026-12-21): it turns wide or back. One tap alone waits this long, then grows the curtain back. */
export const DOUBLE_MS = 260;
export const isDouble = (last: number, now: number): boolean => now - last < DOUBLE_MS;
