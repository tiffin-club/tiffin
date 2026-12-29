import { lum, standsOn, clearestOf } from './sidework.js';

/*
 * How the slides of a work stand (Deck.tsx): the one in the middle large, the edges of its neighbours at both sides, small ones or
 * marks below; and, once it has the screen to itself, the one alone. Pure, in the pixels of the place it stands in.
 */
export interface Shape { n: number; w: number; h: number }
export interface How { /** How far one slide has the place to itself, 0 to 1. */ m: number; /** How far it has stepped back then, to show that there are more. */ e: number; /** The part of the place it may use: left, top, width, height, in pixels. */ r: readonly [number, number, number, number]; /** The size of small things. */ u: number; /** How far small slides stand under it in place of marks. */ st: number; /** How high they are. */ th: number }
export interface Stand { x: number; y: number; cw: number; ch: number; gap: number; rad: number; s: number; b: number; dot: number; dy: number; th: number; most: number; st: number; u: number; pitch: number }
const mix = (a: number, b: number, q: number): number => a + (b - a) * q;

export function standOf(d: Shape, w: number, h: number, { m, e, r, u, st, th }: How): Stand {
  const R = d.w / d.h, [X, Y, W, H] = r, foot = mix(40, th + (th > 40 ? 56 : 44), st) * u, pad = 16 * u, cw = Math.max(1, Math.min(W * (R < 1 ? .84 : .88), (H - foot - pad) * R));
  const A = { x: X + W / 2, y: Y + (H - foot + pad) / 2, cw, gap: 10 * u, rad: 14 * u, s: .92, b: .5, dot: 1, dy: cw / R / 2 + mix(22, 24 + th / 2, st) * u };
  const fit = Math.min(w / d.w, h / d.h) * d.w, E = (w - fit) / w > .3 ? 1 : e, c = fit * (1 - .12 * E);
  const B = { x: w / 2, y: h / 2, cw: c, gap: Math.max(12, w * .014), rad: 14 * E, s: 1 - .08 * E, b: .5 * E, dot: E, dy: c / R / 2 + Math.min(24, (h - c / R) / 4) };
  const at = (k: keyof typeof A): number => mix(A[k], B[k], m), F = { x: at('x'), y: at('y'), cw: at('cw'), gap: at('gap'), rad: at('rad'), s: at('s'), b: at('b'), dot: at('dot'), dy: at('dy') };
  return { ...F, ch: F.cw / R, pitch: F.cw * (1 + F.s) / 2 + F.gap, th: th * u, u, st: st * (1 - m), most: Math.max(3, Math.min(9, Math.floor((W - (W - cw) * .7 + 8 * u) / ((th * R + 8) * u)))) };
}
/** How far from the middle the slide stands that is `v` slides away. */
export const awayOf = (F: Stand, v: number): number => Math.sign(v) * (Math.min(1, Math.abs(v)) * F.pitch + Math.max(0, Math.abs(v) - 1) * (F.cw * F.s + F.gap));
/** Round which one the marks below are laid, `most` of them seen. */
export const markedAt = (n: number, p: number, most: number): number => (n <= most ? (n - 1) / 2 : Math.max((most - 1) / 2, Math.min(n - 1 - (most - 1) / 2, p)));

export interface Drawn { x: number; y: number; k: number; o: number }
/** Slide j with p in the middle: its middle, its scale from its own size, how much of it is seen. */
export function slideAt(d: Shape, F: Stand, j: number, p: number): Drawn & { rad: number } {
  const v = j - p, i = Math.min(1, Math.abs(v)), k = F.cw * mix(1, F.s, i) / d.w;
  return { x: F.x + awayOf(F, v), y: F.y, k, o: Math.abs(v) > 3.5 ? 0 : Math.abs(v) <= 1 ? F.b + (1 - F.b) * Math.min(1, (1 - i) * 1.8) : F.b, rad: F.rad / k };
}
/** Its small one below. */
export function smallAt(d: Shape, F: Stand, j: number, p: number): Drawn {
  const W = F.th * d.w / d.h, mid = markedAt(d.n, p, F.most), v = Math.abs(j - mid) - (F.most - 1) / 2;
  return { x: F.x + (j - mid) * (W + 8 * F.u), y: F.y + F.dy, k: F.th / d.h, o: Math.max(0, 1 - Math.max(0, v)) * mix(1, .5, Math.min(1, Math.abs(j - p))) * F.st };
}
/** Its mark, where there is no room for small ones: k is its half width. */
export function markAt(d: Shape, F: Stand, j: number, p: number): Drawn {
  const mid = markedAt(d.n, p, 7), v = Math.abs(j - mid);
  return { x: F.x + (j - mid) * 13 * F.u, y: F.y + F.dy, k: (d.n > 7 && v > 2.4 ? 2.2 : 3.2) * F.u, o: v > 3.9 ? 0 : Math.min(1, 3.9 - v) * mix(.95, .34, Math.min(1, Math.abs(j - p))) * F.dot * (1 - F.st) };
}
/** Which slide lies under a press, and whether it was a small one; null where none does. */
export function under(d: Shape, F: Stand, p: number, px: number, py: number): { j: number; small: boolean } | null {
  const X = px - F.x, Y = py - F.y, has = (j: number): boolean => j >= 0 && j < d.n, o = Math.round(p);
  if (F.st > .5 && Math.abs(Y - F.dy) < Math.max(22, F.th / 2 + 6)) { const mid = markedAt(d.n, p, F.most), j = Math.round(X / (F.th * d.w / d.h + 8 * F.u) + mid); return has(j) && Math.abs(j - mid) <= F.most / 2 ? { j, small: true } : null; }
  if (Math.abs(Y) > F.ch / 2) return null;
  const j = Math.abs(X) <= F.cw / 2 ? o : o + Math.sign(X); return has(j) ? { j, small: false } : null;
}
/** Where the way back, its details and the AI stand, once it has the screen: in the bands beside it where they are wide enough, else in the corners. As the work is read. */
export function cornersOf(d: Shape, w: number, h: number, small: boolean, lies: boolean, e: number): readonly [number, number] {
  const k = Math.min(w / d.w, h / d.h), gx = (w - d.w * k) / 2, gy = (h - d.h * k) / 2;
  return [gx >= 56 && gx < 160 ? Math.round(gx / 2) : small ? 22 : lies ? 40 : e + 24, gx < 56 && gy >= 56 ? Math.round(gy / 2) : lies ? 36 : Math.max(small ? 26 : 36, Math.round(gy / 2))];
}
/** Past the first and the last it gives a little under the hand. */
const rub = (x: number): number => (1 - 1 / (x * .55 / 60 + 1)) * 60 / 900;
export const heldAt = (n: number, p: number): number => (p < 0 ? -rub(-p * 300) : p > n - 1 ? n - 1 + rub((p - n + 1) * 300) : p);
/** Let go at p, from p0, at v px/s: one slide on at the most. */
export const restsOn = (n: number, p0: number, p: number, v: number): number => Math.max(0, Math.min(n - 1, Math.round(p0) + (Math.abs(v) > 380 ? -Math.sign(v) : Math.abs(p - p0) > .28 ? Math.sign(p - p0) : 0)));
/** The way there, from the speed it had (slides a second). */
export const glide = (a: number, b: number, v: number): ((s: number) => number) => { const W = 14, d = a - b, c = v + W * d; return (s) => b + (d + c * s) * Math.exp(-W * s); };

/** What lies round a slide: in its place the clearest colour it has in it, always a step from its own; alone on the screen its own, a step away. From the pixels of a small copy, and of a soft one. */
export function roundOf(px: ArrayLike<number>, w: number, h: number, soft: ArrayLike<number> = px): { tray: string; full: string; ink: string; fullInk: string } {
  const edge: number[][] = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) { const i = (y * w + x) * 4; edge.push([px[i]!, px[i + 1]!, px[i + 2]!]); }
  const f = [0, 1, 2].map((k) => edge.map((c) => c[k]!).sort((a, b) => a - b)[edge.length >> 1]!), nums = (s: string): number[] => (s.match(/[\d.]+/g) ?? []).map(Number), pale = (c: number[]): boolean => c[0]! * .3 + c[1]! * .59 + c[2]! * .11 > 128, to = (c: number[], q: number): string => `rgb(${f.map((v, i) => Math.round(mix(v, c[i]!, q))).join(' ')})`;
  let g = standsOn(nums(to(nums(clearestOf(soft).c), .3))); if (Math.hypot(...nums(g.c).map((v, i) => v - f[i]!)) < 34) g = standsOn(nums(to(lum(f) > .03 ? [0, 0, 0] : [255, 255, 255], .26)));
  return { tray: g.c, ink: g.ink, full: to(pale(f) ? [0, 0, 0] : [255, 255, 255], pale(f) ? .1 : .085), fullInk: pale(f) ? '#161614' : '#fff' };
}
