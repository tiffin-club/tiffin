/*
 * The curtain and the keyboard, held together like magnets: while the person types in the curtain, its
 * edge comes down to sit on the keyboard, so no page shows between the talk and the keys. The visual viewport shrinks
 * and may scroll up (in a home-screen app the window shrinks with it, measured 12-10, so the window's own height now
 * cannot tell a keyboard from none): the curtain follows that viewport's top and ends exactly at its bottom. Its canopy
 * lies flat while the keys are up (styles.css `[data-meet]`): the arc's corners stood short of the keys and showed the
 * page between the grip and the keyboard's bar (owner 12-11).
 */

/** Less than this between the window and what is visible is a bar or a pan, not a keyboard. */
export const KEYBOARD_MIN = 120;
/** `calm` is the window's height while no keyboard is up. */
export interface Seen { calm: number; vvHeight: number; vvTop: number; typing: boolean; /** The layout window's height: where it is the visible area itself (a Home Screen app), a pan on the way is not real. */ inner?: number }

/** Where the curtain sits and how tall its body is while a keyboard is up, or null when none is. */
export function meet(s: Seen): { top: number; height: number } | null {
  if (!s.typing || s.calm - s.vvHeight < KEYBOARD_MIN) return null;
  // The bottom is rounded up: a fraction of a pixel short is a hairline of page between the curtain and the keys.
  // A Home Screen app's window shrinks to the keys; the pan iOS reports first (measured 12-12: 300 px, gone in 0.3 s) is not followed there.
  const pan = s.inner !== undefined && Math.abs(s.inner - s.vvHeight) <= 2 ? 0 : Math.max(0, s.vvTop);
  const top = Math.round(pan);
  return { top, height: Math.max(0, Math.ceil(pan + s.vvHeight) - top) };
}

/** How long, in ms, the curtain is read every frame after the keys come or go (iOS animates them for about 300 ms and reports late). */
export const SETTLE = 700;

/** The snap: past the keyboard's edge a little and back, as a magnet takes hold; a release falls back without it. */
export const SNAP = { duration: 420, easing: 'cubic-bezier(.3, 1.45, .5, 1)' } as const;
export const LET_GO = { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' } as const;

/** Growing, the curtain's edge goes past the keys, where they hide it; shrinking, past would be short of them, and the page would show. */
export const snapFor = (from: number, end: number): typeof SNAP | typeof LET_GO => (end > from ? SNAP : LET_GO);

/**
 * The comment panel on the keyboard: its foot rests on the visible viewport's bottom while the person types,
 * and it is no taller than that viewport. `inner` is the layout window's height; a home-screen app's window shrinks with
 * the keys, so there the bottom is already 0.
 */
export function lift(s: Seen & { inner: number }): { bottom: number; height: number } | null {
  if (!s.typing || s.calm - s.vvHeight < KEYBOARD_MIN) return null;
  return { bottom: Math.max(0, Math.round(s.inner - s.vvTop - s.vvHeight)), height: Math.max(0, Math.round(s.vvHeight) - 24) };
}
