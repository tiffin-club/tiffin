/*
 * The curtain and the keyboard, held together like magnets (owner 12-09): while the person types in the curtain, its
 * edge comes down to sit on the keyboard, so no page shows between the talk and the keys. The visual viewport shrinks
 * and may scroll up (in a home-screen app the window shrinks with it, measured 12-10, so the window's own height now
 * cannot tell a keyboard from none): the curtain follows that viewport's top and ends at its bottom, less the canopy's
 * flattened lip, which rests on the keys.
 */

/** Less than this between the window and what is visible is a bar or a pan, not a keyboard. */
export const KEYBOARD_MIN = 120;
/** The open canopy's lip under the curtain's body: 28 px of arc at .36 (styles.css). */
export const LIP = 10;

/** `calm` is the window's height while no keyboard is up. */
export interface Seen { calm: number; vvHeight: number; vvTop: number; typing: boolean }

/** Where the curtain sits and how tall its body is while a keyboard is up, or null when none is. */
export function meet(s: Seen): { top: number; height: number } | null {
  if (!s.typing || s.calm - s.vvHeight < KEYBOARD_MIN) return null;
  return { top: Math.max(0, Math.round(s.vvTop)), height: Math.max(0, Math.round(s.vvHeight) - LIP) };
}

/** The snap: past the keyboard's edge a little and back, as a magnet takes hold; a release falls back without it. */
export const SNAP = { duration: 420, easing: 'cubic-bezier(.3, 1.45, .5, 1)' } as const;
export const LET_GO = { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' } as const;

/**
 * The comment panel on the keyboard (owner 12-11): its foot rests on the visible viewport's bottom while the person types,
 * and it is no taller than that viewport. `inner` is the layout window's height; a home-screen app's window shrinks with
 * the keys, so there the bottom is already 0.
 */
export function lift(s: Seen & { inner: number }): { bottom: number; height: number } | null {
  if (!s.typing || s.calm - s.vvHeight < KEYBOARD_MIN) return null;
  return { bottom: Math.max(0, Math.round(s.inner - s.vvTop - s.vvHeight)), height: Math.max(0, Math.round(s.vvHeight) - 24) };
}
