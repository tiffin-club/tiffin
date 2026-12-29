/*
 * The button to an AI that draws out into the field they write in, in numbers alone (grows.ts puts them on the screen): a press pulls its left
 * end, let go it runs ahead of the rest, thin, and the right end stays where it was pressed. A box is [x, y, width, height]; the glass is that
 * box and the tapered drop in it, from the root `a` to the tip `b`, each [x, y, radius].
 */
import { way } from './motion.js';

export type Box = readonly [number, number, number, number];
type Ball = readonly [number, number, number];
export interface Drop { a: Ball; b: Ball; /** How far off two of them begin to melt into each other. */ k: number }
export interface Drawn extends Drop { box: Box }
export const DRAW = {
  spring: { stiffness: 210.3, damping: 22.62 }, ms: 620, /** How much thinner the middle and the tip are where it runs fastest. */ thin: .16, tip: .3, /** Over the keys. */ gap: 10,
  /** The pull of a press, in px and ms; past that it is held. */ press: 16, pressMs: 260,
  /** The glass itself, apart from its shape. */ rise: 380, shadow: [.09, .34], y: [3, 14], blur: [9, 24],
} as const;

const mix = (a: number, b: number, q: number): number => a + (b - a) * q;
const w = Math.sqrt(DRAW.spring.stiffness), z = DRAW.spring.damping / (2 * w), a0 = z * w, d0 = w * Math.sqrt(1 - z * z), goes = way(0, 1, DRAW.spring);
/** How fast it runs, its fastest as 1. */
const TOP = goes.speed(Math.atan(d0 / a0) / d0 * 1000), fast = (ms: number): number => (ms <= 0 ? 0 : Math.min(1, Math.abs(goes.speed(ms)) / TOP));

function drop(x: number, r: number, c: number, h: number, thinner: number): Drawn { const root = h / 2, tip = root * (1 - thinner); return { box: [x, c - h / 2, r - x, h], a: [r - root, c, root], b: [x + tip, c, tip], k: 10 }; }
/** Pressed for so many ms. */
export function pullAt(ms: number, [x, y, bw, h]: Box): Drawn { const q = 1 - (1 - Math.min(1, Math.max(0, ms) / DRAW.pressMs)) ** 3.5; return drop(x - DRAW.press * q, x + bw, y + h / 2, h * (1 - q / h), .022 * q); }
/** So many ms after it set out. `keys` is where the top of the keys is at that moment: it stands at the foot until they lift it. */
export function drawAt(ms: number, from: Box, to: Box, keys: number | null = null, foot: Box = from): Drawn {
  const e = ms >= DRAW.ms ? 1 : goes.at(ms), u = ms >= DRAW.ms ? 0 : fast(ms), q = Math.min(1, e), x = mix(from[0], to[0], e), r = mix(from[0] + from[2], to[0] + to[2], q), h = mix(from[3], to[3], q);
  const y = keys === null ? mix(from[1], to[1], e) : Math.min(foot[1] + (foot[3] - h) / 2, keys - DRAW.gap - h);
  return drop(x, r, y + h / 2, h * (1 - DRAW.thin * u), DRAW.tip * u);
}
/** How far the glass has come to be the field's. */
export const liftAt = (ms: number): number => 1 - (1 - Math.min(1, Math.max(0, ms) / DRAW.rise)) ** 4;

/** The line round one alone, which melts into nothing: its two round ends and what joins them, or a box with round corners. */
function lone(o: { box: Box; r?: number } | Drop | Drawn): string {
  const f = (...v: number[]): string => v.map((x) => +x.toFixed(2)).join(' ');
  if (!('a' in o)) { const [x, y, w0, h0] = o.box, r = Math.min(o.r ?? 1e3, w0 / 2, h0 / 2), to = (X: number, Y: number): string => `A${f(r, r)} 0 0 1 ${f(X, Y)}`; return `M${f(x + r, y)}L${f(x + w0 - r, y)}${to(x + w0, y + r)}L${f(x + w0, y + h0 - r)}${to(x + w0 - r, y + h0)}L${f(x + r, y + h0)}${to(x, y + h0 - r)}L${f(x, y + r)}${to(x + r, y)}Z`; }
  const [ax, ay, ar] = o.a, [bx, by, br] = o.b, h = Math.hypot(bx - ax, by - ay);
  if (h <= Math.abs(ar - br) + .01) { const [x, y, r] = ar >= br ? o.a : o.b; return `M${f(x - r, y)}A${f(r, r)} 0 1 1 ${f(x + r, y)}A${f(r, r)} 0 1 1 ${f(x - r, y)}Z`; }
  const vx = (bx - ax) / h, vy = (by - ay) / h, s = (ar - br) / h, c = Math.sqrt(1 - s * s), at = (x: number, y: number, r: number, side: 1 | -1): string => f(x + r * (vx * s - side * vy * c), y + r * (vy * s + side * vx * c));
  return `M${at(ax, ay, ar, -1)}L${at(bx, by, br, -1)}A${f(br, br)} 0 ${s < 0 ? 1 : 0} 1 ${at(bx, by, br, 1)}L${at(ax, ay, ar, 1)}A${f(ar, ar)} 0 ${s > 0 ? 1 : 0} 1 ${at(ax, ay, ar, -1)}Z`;
}

/** The line round all of them, melted where they are close, as an SVG path: walked in cells of `n` px, over what is far from the line at one step. */
export function outline(parts: readonly ({ box: Box; r?: number } | Drop | Drawn)[], n = 2): string {
  if (parts.length === 1) return lone(parts[0]!);
  const { hypot, abs, min, max, floor, ceil, sqrt } = Math, melt = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
  const one = parts.map((o) => {
    if (!('a' in o)) { const [x, y, bw, bh] = o.box, r = min(o.r ?? 1e3, bw / 2, bh / 2); return { k: 10, e: [x, y, x + bw, y + bh] as const, at: (px: number, py: number): number => { const qx = abs(px - x - bw / 2) - bw / 2 + r, qy = abs(py - y - bh / 2) - bh / 2 + r; return hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r; } }; }
    const [ax, ay, ar] = o.a, [bx, by, br] = o.b, h = hypot(bx - ax, by - ay), vx = (bx - ax) / (h || 1), vy = (by - ay) / (h || 1), s = max(-.99, min(.99, (ar - br) / (h || 1))), c = sqrt(1 - s * s);
    return { k: o.k, e: [min(ax - ar, bx - br), min(ay - ar, by - br), max(ax + ar, bx + br), max(ay + ar, by + br)] as const, at: (px: number, py: number): number => { const dx = px - ax, dy = py - ay; if (h < .5) return hypot(dx, dy) - ar; const u = abs(dy * vx - dx * vy), v = dx * vx + dy * vy, t = v * c - u * s; return t < 0 ? hypot(u, v) - ar : t > c * h ? hypot(u, v - h) - br : u * c + v * s - ar; } };
  });
  const X = floor(min(...one.map((o) => o.e[0])) - 12), Y = floor(min(...one.map((o) => o.e[1])) - 12), W = ceil((max(...one.map((o) => o.e[2])) + 12 - X) / n), H = ceil((max(...one.map((o) => o.e[3])) + 12 - Y) / n), g = new Float32Array((W + 1) * (H + 1)), v = (i: number, j: number): number => g[j * (W + 1) + i]!;
  for (let j = 0; j <= H; j++) for (let i = 0; i <= W;) { let d = 1e4; for (const o of one) d = melt(d, o.at(X + i * n, Y + j * n), o.k); let q = max(1, floor((abs(d) - 10) / n)); while (q-- && i <= W) g[j * (W + 1) + i++] = d; }
  const next = new Map<string, string>(), pts = new Map<string, string>();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, inside = c.filter(([a, b]) => v(a, b) < 0).length; if (!inside || inside === 4) continue; const cut: [string, boolean][] = [];
    for (let q = 0; q < 4; q++) { const a = c[q]!, b = c[(q + 1) % 4]!, p = v(...a), r = v(...b); if (p < 0 === r < 0) continue; const t = p / (p - r), id = `${min(a[0], b[0])},${min(a[1], b[1])},${q % 2}`; pts.set(id, `${(X + (a[0] + (b[0] - a[0]) * t) * n).toFixed(1)} ${(Y + (a[1] + (b[1] - a[1]) * t) * n).toFixed(1)}`); cut.push([id, p < 0]); }
    cut.forEach(([id, leaves], q) => { if (leaves) next.set(id, cut[(q + 1) % cut.length]![0]); });
  }
  let d = ''; while (next.size) { const first = next.keys().next().value!, l: string[] = []; let id: string | undefined = first; while (id !== undefined && next.has(id)) { l.push(pts.get(id)!); const to: string = next.get(id)!; next.delete(id); id = to; } d += 'M' + l.join('L') + 'Z'; }
  return d;
}
