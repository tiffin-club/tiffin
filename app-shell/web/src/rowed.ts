/*
 * The row (docs/INTERACTION_SPEC.md §0.3): over the whole screen the app's buttons stand in one thin row, and the work is laid out under it, so
 * nothing of the app lies on a work and every touch on it is its own. It goes by the size of the screen alone, never by what the work is. No DOM.
 */
import type { Lie } from './gestures.js';

export interface Laid { /** The work was turned to take a wide screen whole. */ flat?: boolean; /** Slides, which keep their own room for the buttons where they lie wide (Deck.tsx). */ slides?: boolean; lie?: Lie }

/** What the most buttons at one side of an upright work take on a wide screen: the edge, three of them, the gaps and some air. */
const BESIDE = { wide: 232, less: 192 };

/** Whether there is a row on a screen of this size: always, but where a work stands upright with room for the buttons at its sides (styles.css, Light.tsx). */
export function isRowed(w: number, h: number, { flat = false, slides = false, lie = 0 }: Laid = {}): boolean {
  if (slides && (lie !== 0 || (w >= 700 && w > h))) return false;
  const upright = !flat && w >= 900 && h >= 600 && w >= h;
  return !upright || w / 2 - h * .4 < (w >= 1200 ? BESIDE.wide : BESIDE.less);
}

/** What the device takes of the work's own edges: the one the row stands at is none of the work's. */
export const clearOf = <E extends { top: number; bottom: number }>(device: E, row: boolean, lie: Lie = 0): E => (!row ? device : lie === -1 ? { ...device, bottom: 0 } : { ...device, top: 0 });

/** How high the row is (styles.css `--row`): the device's own edge, 8 at the least, 4, the buttons, 8. */
export const rowHigh = (top: number, scale: number): number => Math.max(8, top) + 4 + 48 * scale + 8;
