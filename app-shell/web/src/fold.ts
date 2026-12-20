/*
 * Mine's page turn: paper, not a swinging door. The bottom right corner is taken and drawn up and to the left;
 * the page folds along the line half way between where the corner was and where it is, what is folded shows the paper's
 * back, and the page beneath comes into view. How far depends on the finger and nothing else, so a slow hand turns it slowly.
 * The drawing is flat polygons (clip-path), no 3D: see Pages.tsx.
 */
export type Pt = [number, number];
export type Fold = {
  /** The part of the page still flat. */
  visible: Pt[];
  /** The part folded away, where the page beneath shows. */
  revealed: Pt[];
  /** The folded part as it lies over the page: the paper's back. */
  flap: Pt[];
  /** A point on the fold, and the unit normal pointing from the fold to the folded part. */
  m: Pt; n: Pt;
};

/** How far up the corner rises while it goes left, in page widths: it starts on the diagonal and ends level with the page's foot. */
const RISE = .9;

/** Where the corner is when the turn has gone s (0 at rest, 1 over): it leaves on the diagonal and arrives level, at the mirror of where it was over the spine. */
export const cornerOf = (w: number, h: number, s: number): Pt => [w - 2 * w * s, h - RISE * w * Math.sin(Math.PI * s) * (1 - s) ** 1.5];

const rect = (w: number, h: number): Pt[] => [[0, 0], [w, 0], [w, h], [0, h]];

/** A polygon cut to one side of a line: what has f(p) <= 0 stays (Sutherland–Hodgman). */
function cut(poly: Pt[], f: (p: Pt) => number): Pt[] {
  const out: Pt[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!, fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out;
}

/** A point's mirror image over the fold. */
export const reflectOf = (f: Pick<Fold, 'm' | 'n'>, p: Pt): Pt => {
  const d = (p[0] - f.m[0]) * f.n[0] + (p[1] - f.m[1]) * f.n[1];
  return [p[0] - 2 * d * f.n[0], p[1] - 2 * d * f.n[1]];
};

export function foldOf(w: number, h: number, s: number): Fold {
  const page = rect(w, h);
  if (s <= 0) return { visible: page, revealed: [], flap: [], m: [w, h], n: [1, 0] };
  if (s >= 1) return { visible: [], revealed: page, flap: [], m: [0, h], n: [1, 0] };
  const [cx, cy] = cornerOf(w, h, s);
  const m: Pt = [(w + cx) / 2, (h + cy) / 2];
  const len = Math.hypot(w - cx, h - cy);
  const n: Pt = [(w - cx) / len, (h - cy) / len];
  const side = (p: Pt): number => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1];
  const visible = cut(page, side);
  const revealed = cut(page, (p) => -side(p));
  const flap = clipToPage(revealed.map((p) => reflectOf({ m, n }, p)), w, h);
  return { visible, revealed, flap, m, n };
}

/**
 * The fold for a turn along a way: across, the corner goes right to left (foldOf); up and down, the same fold with the page's
 * sides swapped, so the bottom corner rises to the top, as a calendar's leaf goes over.
 */
export function foldAlong(w: number, h: number, s: number, way: 'across' | 'down'): Fold {
  if (way === 'across') return foldOf(w, h, s);
  const f = foldOf(h, w, s), t = (p: Pt): Pt => [p[1], p[0]];
  return { visible: f.visible.map(t), revealed: f.revealed.map(t), flap: f.flap.map(t), m: t(f.m), n: t(f.n) };
}

/**
 * The fold as a CSS matrix: the mirror over the fold line. A copy of the leaf drawn through it, cut to what the fold
 * revealed, lies exactly on the flap: the paper's own print seen from behind.
 */
export function mirrorOf(f: Pick<Fold, 'm' | 'n'>): string {
  const [nx, ny] = f.n, k = 2 * (f.m[0] * nx + f.m[1] * ny), r = (v: number): string => (Math.round(v * 1e4) / 1e4).toString();
  return `matrix(${r(1 - 2 * nx * nx)}, ${r(-2 * nx * ny)}, ${r(-2 * nx * ny)}, ${r(1 - 2 * ny * ny)}, ${r(k * nx)}, ${r(k * ny)})`;
}

/** A polygon cut to the page. */
function clipToPage(poly: Pt[], w: number, h: number): Pt[] {
  return cut(cut(cut(cut(poly, (p) => -p[0]), (p) => p[0] - w), (p) => -p[1]), (p) => p[1] - h);
}

/** A polygon as a clip-path, in the page's own pixels; nothing as a path that clips everything. */
export const clipOf = (poly: Pt[]): string =>
  poly.length < 3 ? 'polygon(0px 0px)' : `polygon(${poly.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;

/** A linear-gradient's angle and its start offset, so a ramp can begin on the fold and run along d (a unit vector) across a w by h box. */
export function rampOf(w: number, h: number, m: Pt, d: Pt): { deg: number; from: number } {
  const length = w * Math.abs(d[0]) + h * Math.abs(d[1]);
  return { deg: (Math.atan2(d[0], -d[1]) * 180) / Math.PI, from: length / 2 + (m[0] - w / 2) * d[0] + (m[1] - h / 2) * d[1] };
}

/** How far the finger carries a leaf: its whole way is this many page heights of drag (Pages.tsx). */
export const REACH = .6;
/** Below this speed (px per ms) the hand was resting, not flicking. */
const FLICK = .3;

/**
 * How long a leaf takes to go on to where it is going, in ms: `dist` is how much of its way is left (0 to 1), `v` the hand's
 * speed on letting go (px per ms, either way). The paper's own pace is as slow as the way is long (at least 320, at most 900);
 * a flick carries the leaf on at its own speed, never shorter than 200 and never slower than the paper.
 */
export function settleMs(dist: number, v: number | undefined, h: number): number {
  const paper = Math.max(320, 900 * dist), speed = Math.abs(v ?? 0);
  if (speed < FLICK) return paper;
  return Math.min(paper, Math.max(200, (dist * REACH * h) / speed));
}
