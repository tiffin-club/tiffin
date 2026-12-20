/*
 * The player's small window (Player.tsx; owner 2026-12-20: "유튜브 앱인앱"): where it goes when it is let go, and when a throw
 * ends it. No DOM here.
 */
export type Corner = 'tl' | 'tr' | 'bl' | 'br';
/** How much of the window must be past the screen's side, let go there, to end it. */
export const THROW = 0.45;
/** The corner nearest where the window was let go. */
export const cornerOf = (cx: number, cy: number, w: number, h: number): Corner => `${cy < h / 2 ? 't' : 'b'}${cx < w / 2 ? 'l' : 'r'}` as Corner;
/** Whether a window let go at this box is thrown off the screen: more than THROW of it past a side. */
export const thrownOff = (box: { left: number; right: number; width: number }, w: number): boolean => Math.max(0, -box.left, box.right - w) / Math.max(1, box.width) > THROW;
