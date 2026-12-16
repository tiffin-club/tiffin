/*
 * A bottom sheet goes down with the finger, 1:1, and on letting go closes or comes back (docs/INTERACTION_SPEC.md §3).
 * The numbers are Vaul's (emilkowalski/vaul src/constants.ts): a flick faster than 0.4 px/ms, or a quarter of its height,
 * closes it; a list that scrolled within 100 ms keeps the finger. The close button and Escape stay the other ways out.
 */
export const FLICK = 0.4;
export const CLOSE_AT = 0.25;
export const SCROLL_LOCK = 100;
export const SETTLE_MS = 500;

/** Let go `dy` px below where it rests, moving `v` px/ms (down is positive), on a sheet `h` px tall. */
export const released = (dy: number, v: number, h: number): 'close' | 'stay' => (v < 0 ? 'stay' : v > FLICK || dy > CLOSE_AT * h ? 'close' : 'stay');

/** Whether a downward drag that starts on the list is the sheet's: the list at its top, and not scrolled a moment ago. */
export const mayDrag = (scrollTop: number, scrolledAt: number, now: number): boolean => scrollTop <= 0 && now - scrolledAt >= SCROLL_LOCK;
