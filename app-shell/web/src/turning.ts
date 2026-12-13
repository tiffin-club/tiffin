/*
 * How a tiffin's pages turn, up and down (owner 12-13: a tiffin is one book, its pages turn up and down; the person
 * picks the turn). Six turns, every one a function of where a page stands: x is its place from the page on stage, in
 * pages (0 on stage, 1 the next one below, -1 the one turned away above), moved by the finger as it drags. The same
 * pose is set while the finger holds the page and, on release, eased to its end by the stage's own transition, so a
 * key, a wheel and a finger all play the same turn. Paper is the folding leaf of fold.ts, drawn by its own shapes.
 */
export const TURNS = ['push', 'cover', 'cube', 'paper', 'fade', 'cut'] as const;
export type Turning = (typeof TURNS)[number];

/** Where the turn chosen is kept on this device (and on the account: the setting carries it there). */
export const TURNING_KEY = 'tiffin.turn';

/** What a kept value names: one of the six, else the push, the default. */
export const turningOf = (v: unknown): Turning => ((TURNS as readonly unknown[]).includes(v) ? (v as Turning) : 'push');

/** The turn shown: the account's, where they chose one there (it follows them to every device); else this device's. */
export const keptTurning = (account: unknown, device: unknown): Turning => turningOf(TURNS.includes(account as Turning) ? account : device);

/** The turn played: a person who asked for less motion gets the fade, whatever they chose. */
export const playedTurning = (chosen: Turning, still: boolean): Turning => (still ? 'fade' : chosen);

/** A page's pose: its transform, how much of it shows, and how dark the veil over it is (cover and cube only). */
export type Pose = { transform: string; opacity: number; dim: number };

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const r2 = (v: number): number => Math.round(v * 100) / 100;

/**
 * The pose of a page at place x on a stage h pixels high, for one turn. `rest`: nothing is moving, and the page on stage
 * lies flat with no transform at all (WebKit paints no page in a frame turned in 3D: cube.ts).
 */
export function poseOf(kind: Turning, x: number, h: number, rest = false): Pose {
  const flat: Pose = { transform: 'none', opacity: 1, dim: 0 };
  const far = Math.abs(x) >= 1;
  switch (kind) {
    case 'push':
      return { transform: `translate3d(0, ${r2(x * h)}px, 0)`, opacity: 1, dim: 0 };
    case 'cover':
      // The next one comes up over; the one under stays, drawing back a little into the dark.
      if (x >= 0) return { transform: `translate3d(0, ${r2(x * h)}px, 0) scale(1)`, opacity: rest && far ? 0 : 1, dim: 0 };
      return { transform: `translate3d(0, 0px, 0) scale(${r2(1 + .06 * clamp(x, -1, 0))})`, opacity: far ? 0 : 1, dim: r2(.55 * clamp(-x, 0, 1)) };
    case 'cube': {
      // A face of a cube standing on its bottom edge: the next is its floor, coming round to the front as the cube turns up.
      if (rest && x === 0) return flat;
      const deg = clamp(-90 * x, -90, 90);
      return { transform: `perspective(${Math.round(h * 2.4)}px) translate3d(0, 0, ${-Math.round(h / 2)}px) rotateX(${r2(deg)}deg) translate3d(0, 0, ${Math.round(h / 2)}px)`, opacity: far ? 0 : 1, dim: r2(.5 * clamp(Math.abs(x), 0, 1)) };
    }
    case 'fade':
      // In place: the page above (the next, or the one leaving on a way back) shows as much as it has come; the one under stays whole.
      return { transform: 'none', opacity: x >= 0 ? r2(clamp(1 - x, 0, 1)) : far ? 0 : 1, dim: 0 };
    case 'cut':
      return { transform: 'none', opacity: Math.abs(x) < .5 ? 1 : 0, dim: 0 };
    case 'paper':
      return flat;
  }
}

/** Which page lies over which: the one further down the book is on top, so the next covers and a way back uncovers. */
export const layerOf = (k: number): number => 5 + k;

/**
 * A wheel, or a trackpad and its glide, turns one page per gesture: its steps add up until they reach `reach` px, that
 * turns once, and nothing more turns until the wheel has been quiet for `quiet` ms (the glide after a flick keeps coming).
 */
export function wheeler(reach = 40, quiet = 400): (dy: number, t: number) => 1 | -1 | 0 {
  let sum = 0, last = -Infinity, spent = false;
  return (dy, t) => {
    if (t - last > quiet) { sum = 0; spent = false; }
    last = t;
    if (spent) return 0;
    sum += dy;
    if (Math.abs(sum) < reach) return 0;
    spent = true;
    return sum > 0 ? 1 : -1;
  };
}
