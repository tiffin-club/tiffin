/*
 * What a hand means over a work that has the screen. Two fingers going the same way across it lay it on its side, a quarter turn
 * the way a sheet of paper under them would go, and stand it up again; two quick presses in one place are a like. Pure: useTwain.ts hears the fingers, App.tsx acts.
 */
export type Point = readonly [number, number];
export type Two = readonly [Point, Point];
/** How a work stands: upright, or on its side with its top to the right (1) or to the left (-1). */
export type Lie = -1 | 0 | 1;
type Edges = { top: number; right: number; bottom: number; left: number };

/** Where a point of the screen is for whoever holds the work as it lies. */
export const seen = ([x, y]: Point, lie: Lie): Point => (lie ? [y * lie, -x * lie] : [x, y]);
/** The screen's edges as the work on its side has them. */
export const laidEdges = <E extends Edges>(e: E, lie: Lie): E => (lie === 1 ? { ...e, top: e.right, right: e.bottom, bottom: e.left, left: e.top } : lie === -1 ? { ...e, top: e.left, right: e.top, bottom: e.right, left: e.bottom } : e);

const mid = (p: Two): Point => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], wide = (p: Two): number => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
/** Two fingers go as one: the same way within some 45 degrees, and neither far behind the other. */
export const asOne = (from: Two, to: Two): boolean => {
  const [a, b] = [0, 1].map((i) => [to[i]![0] - from[i]![0], to[i]![1] - from[i]![1]] as const) as [Point, Point], n = Math.hypot(...a), m = Math.hypot(...b);
  return Math.min(n, m) >= .4 * Math.max(n, m) && a[0] * b[0] + a[1] * b[1] > .7 * n * m;
};

export type Sweep = { is: 'wait' } | { is: 'no' } | { is: 'lay'; /** Which way across it began. */ way: 1 | -1; axis: 0 | 1; at: number };
/** The way a sheet of paper goes round its middle, `mid` down the screen, under fingers that push it across from here: over the middle its top goes along with them, under it its foot does. */
export const turnsTo = (way: 1 | -1, y: number, mid: number): 1 | -1 => (y < mid ? way : way === 1 ? -1 : 1);
/** What two fingers are doing, from where they came down. One that lies is swept either way; an upright one across. */
export function sweepOf(from: Two, to: Two, lie: Lie): Sweep {
  const a = mid(from), b = mid(to), dx = b[0] - a[0], dy = b[1] - a[1], axis = Math.abs(dx) >= Math.abs(dy) ? 0 : 1;
  if (Math.hypot(dx, dy) < 10 || !asOne(from, to)) return { is: 'wait' };
  if (axis && !lie) return Math.abs(dy) > 28 ? { is: 'no' } : { is: 'wait' };
  return { is: 'lay', way: (axis ? dy : dx) < 0 ? -1 : 1, axis, at: b[axis] };
}
/** The fingers open or close on the way: it is a pinch, and the work goes back. */
export const pinched = (from: Two, to: Two): boolean => { const a = mid(from), b = mid(to), o = Math.abs(wide(to) - wide(from)); return o > 80 && o > Math.hypot(b[0] - a[0], b[1] - a[1]) * .9; };
/** How far along the turn is, 0 to 1. */
export const layDepth = (d: number, screen: number): number => Math.max(0, Math.min(1, d / (screen * .8)));
/** Let go here, at this speed along its way (px/s): it goes on. */
export const laysDown = (k: number, v: number): boolean => v > 350 || (k > .22 && v > -200);

export interface Press { id: string; at: Point; t: number }
/** A second press on the same work, in the same place and soon after: a like. */
export const isTwice = (a: Press | null, b: Press): boolean => a !== null && a.id === b.id && b.t - a.t < 350 && Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]) < 44;
