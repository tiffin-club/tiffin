/*
 * A work comes in the outline of the objet that stood in its place, and opens out into its card: an arch and a card as so many
 * points each, one becoming the other. DOM-free.
 */
export type Point = [number, number];
const M = 224, PI = Math.PI;
const arc = (cx: number, cy: number, r: number, a: number, b: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });

/** Any outline in M even points, from the middle of its foot all the way round. */
function round(P: Point[]): Point[] {
  const Q = [...P, P[0]!], L = [0];
  for (let i = 1; i < Q.length; i++) L.push(L[i - 1]! + Math.hypot(Q[i]![0] - Q[i - 1]![0], Q[i]![1] - Q[i - 1]![1]));
  let j = 0;
  return Array.from({ length: M }, (_, i) => {
    const l = L[L.length - 1]! * i / M;
    while (L[j + 1]! < l) j++;
    const k = (l - L[j]!) / (L[j + 1]! - L[j]! || 1), a = Q[j]!, b = Q[j + 1]!;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  });
}
/** One of the room's own size, its foot at nought and up as more. */
const ARCH = round([[0, 0], ...arc(.43, .04, .04, -PI / 2, 0, 8), ...Array.from({ length: 61 }, (_, i): Point => { const t = i / 60 * PI, c = Math.cos(t); return [.47 * Math.sign(c) * Math.abs(c) ** .86, .56 + .50 * Math.sin(t) ** .86]; }), ...arc(-.43, .04, .04, PI, PI * 1.5, 8)]);
/** `u` points of the screen for one, the middle of its foot at x, y. */
export const archAt = (x: number, y: number, u: number): Point[] => ARCH.map(([a, b]) => [x + a * u, y - b * u]);
/** A card, its top left corner at nought. */
export const cardAt = (w: number, h: number, r: number): Point[] => round([[w / 2, h], ...arc(w - r, h - r, r, PI / 2, 0, 12), ...arc(w - r, r, r, 0, -PI / 2, 12), ...arc(r, r, r, -PI / 2, -PI, 12), ...arc(r, h - r, r, PI, PI / 2, 12)]);
export const between = (A: Point[], B: Point[], e: number): Point[] => A.map((p, i) => [p[0] + (B[i]![0] - p[0]) * e, p[1] + (B[i]![1] - p[1]) * e]);

/** A picture as large as the card (w by h) laid into that outline, always covering it: how it is moved and made small, and what of it is seen. */
export function inside(P: Point[], w: number, h: number): { x: number; y: number; s: number; clip: string } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.max((x1 - x0) / w, (y1 - y0) / h, .02), x = (x0 + x1) / 2 - w * s / 2, y = (y0 + y1) / 2 - h * s / 2;
  return { x, y, s, clip: `polygon(${P.map(([a, b]) => `${((a - x) / s).toFixed(1)}px ${((b - y) / s).toFixed(1)}px`).join(',')})` };
}
