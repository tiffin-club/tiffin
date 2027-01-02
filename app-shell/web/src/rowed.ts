/*
 * The row (docs/INTERACTION_SPEC.md §0.3): over the whole screen the app's buttons stand in one thin row, and the work is laid out under it, so
 * nothing of the app lies on a work and every touch on it is its own. On a phone that lies its height is what it has least of, so there they stand at
 * its two ends instead, where the device takes its own room, and the work has all of the height. It goes by the size of the screen alone, never by what the work is. No DOM.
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

/** Whether the buttons of that row stand at the two ends of the screen. */
export const atEnds = (w: number, h: number, { slides = false, lie = 0 }: Laid = {}): boolean => !slides && lie === 0 && w > h && h < 600;
/** How wide an end is (styles.css `--end`): a button and air, or what the device takes there, the same at both. */
export const endWide = (d: { left: number; right: number }): number => Math.max(64, d.left, d.right);

/** Whether the way to the whole screen has a place of its own in the row: five of them stand between Back and More, with air. Where they do not, it has the pen's, which More has too. */
export const fiveFit = (w: number, scale: number): boolean => w - 2 * ((w < 600 ? 16 : 24) + 48 * scale) - 16 >= 5 * 48 * scale;

/** What the device takes of the work's own edges: the one the row stands at, or the two, are none of the work's. */
export const clearOf = <E extends { top: number; right: number; bottom: number; left: number }>(device: E, row: boolean | 'ends', lie: Lie = 0): E => (!row ? device : row === 'ends' ? { ...device, right: 0, left: 0 } : lie === -1 ? { ...device, bottom: 0 } : { ...device, top: 0 });

/** How high the row is (styles.css `--row`): the device's own edge, 8 at the least, 4, the buttons, 8. */
export const rowHigh = (top: number, scale: number): number => Math.max(8, top) + 4 + 48 * scale + 8;
