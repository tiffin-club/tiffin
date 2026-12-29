/*
 * How finely the objets are drawn, by what the machine keeps up with. It gets coarser within the first second where frames come
 * late, softer shadows first and then fewer points; and where that makes no frame come sooner, the screen itself is the slow one
 * (a phone saving its battery shows thirty a second), and what was given up is taken back. The last grade is for a computer without
 * graphics of its own, which can do nothing else while it draws: there a picture is drawn only while something moves, coarsely, and
 * one more, a sharp one, when it comes to rest; until something moves again the computer is free for whoever presses.
 */
export interface Grade { /** How many looks at a shadow make its edge soft. */ taps: number; /** Of the points there would be along a side. */ sharp: number; /** At rest nothing is drawn. */ rests?: true }
export const GRADES: Grade[] = [{ taps: 12, sharp: 1 }, { taps: 8, sharp: .85 }, { taps: 6, sharp: .72 }, { taps: 5, sharp: .6 }, { taps: 4, sharp: .5, rests: true }];
/** Coarser than this in all, and it is seen on a screen that has one point where others have two or three. */
const LEAST = .7;
/** So many points in all, where it can rest: while something moves, and for the one picture that stays. */
const MOVING = .4e6, RESTING = 1.3e6;
/** How many points of the canvas there are along one of the page's, on a screen that has `own` of its own, for a page so wide and high. */
export function points(grade: number, own: number, W: number, H: number, rest = false): number {
  const g = GRADES[grade]!, of = (all: number): number => Math.sqrt(all / Math.max(1, W * H));
  if (!g.rests) return Math.max(LEAST, own * g.sharp);
  return rest ? Math.min(own, of(RESTING)) : Math.min(own * g.sharp, points(grade - 1, own, W, H) * .8, of(MOVING));
}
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
