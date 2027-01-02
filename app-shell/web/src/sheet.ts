/*
 * A bottom sheet goes down with the finger, 1:1, and on letting go closes or comes back (docs/INTERACTION_SPEC.md §3).
 * The numbers are Vaul's (emilkowalski/vaul src/constants.ts): a flick faster than 0.4 px/ms, or a quarter of its height,
 * closes it; a list that scrolled within 100 ms keeps the finger. The close button and Escape stay the other ways out.
 */
import { SPRINGS, stepsOf, way } from './motion.js';

export const FLICK = 0.4;
export const CLOSE_AT = 0.25;
export const SCROLL_LOCK = 100;

/** Let go `dy` px below where it rests, moving `v` px/ms (down is positive), on a sheet `h` px tall. */
export const released = (dy: number, v: number, h: number): 'close' | 'stay' => (v < 0 ? 'stay' : v > FLICK || dy > CLOSE_AT * h ? 'close' : 'stay');

/** Whether a downward drag that starts on the list is the sheet's: the list at its top, and not scrolled a moment ago. */
export const mayDrag = (scrollTop: number, scrolledAt: number, now: number): boolean => scrollTop <= 0 && now - scrolledAt >= SCROLL_LOCK;

/** Let go `gap` px short of its high place, moving `v` px/ms (down is positive), `all` px from low to high: whether it goes up. */
export const goesUp = (gap: number, v: number, all: number): boolean => (Math.abs(v) > FLICK ? v < 0 : gap < all / 2);

/** A switch taken across (Switch.tsx), let go: on, where its glass stands past the middle, or was going that way faster than a hand that rests. */
export const turnsOn = (at: number, v: number): boolean => (Math.abs(v) > .004 ? v > 0 : at > .5);

/** The way a sheet goes once it is let go `dy` px down, moving `v` px/ms: back up, or off its foot, on from the speed of the hand. `gone` is when it is out of sight. */
export function letGo(dy: number, v: number, h: number, close: boolean): { steps: number[]; ms: number; gone: number } {
  const to = close ? h : 0, { ms } = SPRINGS.sheet, steps = stepsOf(way(dy, to, SPRINGS.sheet, v * 1000), to, ms).map((y) => Math.max(0, y));
  const out = steps.findIndex((y) => y >= h * .97);
  return { steps, ms, gone: close && out > 0 ? out * ms / (steps.length - 1) : ms };
}
