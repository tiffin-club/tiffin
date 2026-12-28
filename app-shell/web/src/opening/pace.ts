/*
 * How finely the objets are drawn, by what the machine keeps up with. It gets coarser within the first second where frames come
 * late, softer shadows first and then fewer points; and where that makes no frame come sooner, the screen itself is the slow one
 * (a phone saving its battery shows thirty a second), and what was given up is taken back.
 */
export interface Grade { /** How many looks at a shadow make its edge soft. */ taps: number; /** Of the points there would be along a side. */ sharp: number }
export const GRADES: Grade[] = [{ taps: 12, sharp: 1 }, { taps: 8, sharp: .85 }, { taps: 6, sharp: .72 }, { taps: 5, sharp: .6 }, { taps: 4, sharp: .5 }];
/** Later than this, on the whole, and movement is seen to stumble (ms). */
const LATE = 23;
/** Where to begin, by how long one picture took to draw (ms): there is no need to stumble first. */
export const gradeFor = (ms: number): number => [22, 38, 64, 110].filter((v) => ms > v).length;

/** Told how long each frame took (ms) while things move, it says which grade the next is drawn in. */
export function pace(first = 0): (ms: number) => number {
  let at = first, all = 0, n = 0, skip = 3, settled = false, from: { at: number; ms: number } | null = null;
  return (ms) => {
    // The first frames of a grade are spent on making its own room.
    if (settled || skip-- > 0) return at;
    all += Math.min(ms, 400); n++;
    if (n < 6 || (all < 260 && n < 20)) return at;
    const took = all / n; all = n = 0;
    if (from && at - from.at >= 2 && took > from.ms * .9) { at = from.at; settled = true; return at; }
    if (took <= LATE) { from = null; return at; }
    if (at === GRADES.length - 1) { settled = true; return at; }
    from ??= { at, ms: took };
    at = Math.min(GRADES.length - 1, at + (took > LATE * 2.4 ? 2 : 1)); skip = 2;
    return at;
  };
}
