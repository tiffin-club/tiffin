/*
 * How a tiffin's pages turn, up and down (owner 12-13: a tiffin is one book, its pages turn up and down; the person
 * picks the turn). Four turns (owner 12-13: cover and cut went, they did not read apart from push and fade), every one a function of where a page stands: x is its place from the page on stage, in
 * pages (0 on stage, 1 the next one below, -1 the one turned away above), moved by the finger as it drags. The same
 * pose is set while the finger holds the page and, on release, eased to its end by the stage's own transition, so a
 * key, a wheel and a finger all play the same turn. Paper is the folding leaf of fold.ts, drawn by its own shapes.
 */
export const TURNS = ['push', 'paper', 'cube', 'fade'] as const;
export type Turning = (typeof TURNS)[number];

/** Where the turn chosen is kept on this device (and on the account: the setting carries it there). */
export const TURNING_KEY = 'tiffin.turn';

/**
 * The turns a person picks from (owner 2026-12-20: "기본효과 동의"): push first, the default, then paper and fade. The cube
 * is the pill's alone now, Lounge to Mine, so a turn means going to another work and the cube going to another place.
 */
export const CHOICES = ['push', 'paper', 'fade'] as const satisfies readonly Turning[];

/** What a kept value names: paper, push or fade; anything else (none kept, a cube, a cover or a cut kept before) reads as push: the works stand edge to edge and go by together. */
export const turningOf = (v: unknown): Turning => ((CHOICES as readonly unknown[]).includes(v) ? (v as Turning) : 'push');

/** Which way the works turn (owner 2026-12-20: "위아래 양옆 선택권은 줘"): across, the default, or up and down. */
export const WAYS = ['across', 'down'] as const;
export type Way = (typeof WAYS)[number];
/** Where the way chosen is kept, on this device. */
export const WAY_KEY = 'tiffin.turn.way';
export const wayOf = (v: unknown): Way => (v === 'down' ? 'down' : 'across');

/** The turn shown: the account's, where they chose one there (it follows them to every device); else this device's. */
/** The account's turn, else this device's, else the house's own default (src/admin/settings.ts), else push. */
export const keptTurning = (account: unknown, device: unknown, house?: unknown): Turning => turningOf(CHOICES.includes(account as never) ? account : CHOICES.includes(device as never) ? device : house);

/** The turn played: a person who asked for less motion gets the fade, whatever they chose. */
export const playedTurning = (chosen: Turning, still: boolean): Turning => (still ? 'fade' : chosen);

/** A page's pose: its transform, how much of it shows, and how dark the veil over it is (the cube only). */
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
    case 'cube': {
      // A face of a cube standing on its bottom edge: the next is its floor, coming round to the front as the cube turns up.
      if (rest && x === 0) return flat;
      const deg = clamp(-90 * x, -90, 90);
      return { transform: `perspective(${Math.round(h * 2.4)}px) translate3d(0, 0, ${-Math.round(h / 2)}px) rotateX(${r2(deg)}deg) translate3d(0, 0, ${Math.round(h / 2)}px)`, opacity: far ? 0 : 1, dim: r2(.5 * clamp(Math.abs(x), 0, 1)) };
    }
    case 'fade':
      // In place: the page above (the next, or the one leaving on a way back) shows as much as it has come; the one under stays whole.
      return { transform: 'none', opacity: x >= 0 ? r2(clamp(1 - x, 0, 1)) : far ? 0 : 1, dim: 0 };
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

/**
 * Focus's turn to the next work (owner 2026-12-19): the line stands as the faces of a cube seen from outside, each turned
 * about the edge it shares with the face on stage. `x` is a face's place, the finger's drag included: 0 on stage, 1 the
 * next, -1 the one before. Less motion asked: nothing turns, only the work on stage shows.
 */
export function sideOf(x: number, w: number, still = false): { transform: string; origin: string; hidden: boolean } {
  if (still) return { transform: 'none', origin: 'center', hidden: x !== 0 };
  const k = clamp(x, -1, 1);
  return { transform: `translate3d(${r2(k * w)}px, 0, 0) rotateY(${r2(k * 90)}deg)`, origin: k < 0 ? 'right center' : 'left center', hidden: Math.abs(x) >= 1 };
}
