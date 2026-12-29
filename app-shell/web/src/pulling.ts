/* How a pulled list goes, in numbers alone (pull.ts plays them). */

/** Enough: let go from here on, it is asked for again. */
export const ENOUGH = 72;
/** How far a finger goes on while the list holds there, and by how much it still gives. */
const HOLD = 26, GIVES = .1;
const FAR = 190, rub = (d: number): number => (1 - 1 / ((d * .55) / FAR + 1)) * FAR;
/** The finger's own way to that place. */
const TO_ENOUGH = (FAR / .55) * (ENOUGH / (FAR - ENOUGH));
/** Where the list stands for a finger that has gone `d` px down. */
export function pulled(d: number): number {
  if (d <= 0) return 0;
  if (d <= TO_ENOUGH) return rub(d);
  const over = d - TO_ENOUGH, held = Math.min(over, HOLD) * GIVES;
  return over <= HOLD ? ENOUGH + held : ENOUGH + held + rub(d - HOLD) - ENOUGH;
}
/** The glass is seen before it goes, the works being in ever so soon; each picture's goes a little after the one over it, and none waits long for its turn. */
export const VEIL_MS = 320, LIFT_MS = 640, NEXT_MS = 80;
export const turnsOf = (tops: readonly number[]): number[] => { const rows = [...new Set(tops.map((t) => Math.round(t / 40)))].sort((a, b) => a - b); return tops.map((t) => Math.min(5, rows.indexOf(Math.round(t / 40))) * NEXT_MS); };

/** A pull begins once it is plainly one: down, and more down than aside. */
export const isPull = (dx: number, dy: number): boolean | null => (Math.hypot(dx, dy) < 6 ? null : dy > 0 && dy > Math.abs(dx) * 1.2);
