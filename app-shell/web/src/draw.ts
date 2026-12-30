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
  /** The pull of a press, in px and ms; past that it is held. */ press: 16, pressMs: 260, /** A finger that has gone so far to the left draws it out, which gives by this much at the most. */ tug: 8, gives: 420,
  /** The glass itself, apart from its shape. */ rise: 380, shadow: [.09, .34], y: [3, 14], blur: [9, 24],
} as const;

const mix = (a: number, b: number, q: number): number => a + (b - a) * q;
const w = Math.sqrt(DRAW.spring.stiffness), z = DRAW.spring.damping / (2 * w), a0 = z * w, d0 = w * Math.sqrt(1 - z * z), goes = way(0, 1, DRAW.spring);
/** How fast it runs, its fastest as 1. */
const TOP = goes.speed(Math.atan(d0 / a0) / d0 * 1000), fast = (ms: number): number => (ms <= 0 ? 0 : Math.min(1, Math.abs(goes.speed(ms)) / TOP));

function drop(x: number, r: number, c: number, h: number, thinner: number): Drawn { const root = h / 2, tip = root * (1 - thinner); return { box: [x, c - h / 2, r - x, h], a: [r - root, c, root], b: [x + tip, c, tip], k: 10 }; }
/** Pressed for so many ms. */
export function pullAt(ms: number, [x, y, bw, h]: Box): Drawn { const q = 1 - (1 - Math.min(1, Math.max(0, ms) / DRAW.pressMs)) ** 3.5; return drop(x - DRAW.press * q, x + bw, y + h / 2, h * (1 - q / h), .022 * q); }
/** Drawn out to the left by a finger that has gone so far: the further, the less it gives, and no nearer the edge than `edge`. */
export function tugAt(d: number, [x, y, bw, h]: Box, edge: number): Drawn { const far = Math.max(0, d), n = Math.min(x - edge, DRAW.press + (1 - 1 / (far * .55 / DRAW.gives + 1)) * DRAW.gives); return drop(x - n, x + bw, y + h / 2, h * (1 - Math.min(DRAW.thin, n / 900)), .24 * Math.min(1, n / 160)); }
/** So many ms after it set out. `keys` is where the top of the keys is at that moment: it stands at the foot until they lift it. */
export function drawAt(ms: number, from: Box, to: Box, keys: number | null = null, foot: Box = from): Drawn {
  const e = ms >= DRAW.ms ? 1 : goes.at(ms), u = ms >= DRAW.ms ? 0 : fast(ms), q = Math.min(1, e), x = mix(from[0], to[0], e), r = mix(from[0] + from[2], to[0] + to[2], q), h = mix(from[3], to[3], q);
  const y = keys === null ? mix(from[1], to[1], e) : Math.min(foot[1] + (foot[3] - h) / 2, keys - DRAW.gap - h);
  return drop(x, r, y + h / 2, h * (1 - DRAW.thin * u), DRAW.tip * u);
}
/** How far the glass has come to be the field's. */
export const liftAt = (ms: number): number => 1 - (1 - Math.min(1, Math.max(0, ms) / DRAW.rise)) ** 4;

/** The faces of the AIs, which come out of the field over it as one drop: its springs start `late` one after the other, and it lets go of the field between `lets` of the way. */
export const DROP = { ms: 560, up: 1.15, late: .12, gap: 12, r: [32, 23], join: [36, 10], lets: [.42, .74], /** A finger near one makes it as large as this, from so far, and it follows in so many ms. */ big: 56, near: 34, follow: 64 } as const;
/** Where each face stands, from the right end, and how large it is. */
export type Seat = readonly [number, number];
const SEATS: readonly Seat[] = [[32, 48], [86, 42], [135, 37], [180, 33]];
export const seatsFor = (n: number, wide: number): Seat[] => Array.from({ length: n }, (_, i) => SEATS[i] ?? [180 + Math.min(45, (wide - 204) / (n - 4)) * (i - 3), 33]);
const soft = (x: number, a: number, b: number): number => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
/** So many ms after the button was let go, over the field as it is then. */
export function dropAt(ms: number, bar: Box, seats: readonly Seat[] = SEATS): Drop & { faces: { x: number; on: number; d: number }[] } {
  const t = Math.min(1, Math.max(0, ms / DROP.ms * 1.18 - .18)), s = t * DROP.ms, late = s - DROP.late * 1000, on = (x: number): number => (x <= 0 ? 0 : goes.at(x)), up = Math.min(1.04, on(s * DROP.up)), out = on(late), far = seats.at(-1)![0] + 1, right = bar[0] + bar[2];
  const y = bar[1] + bar[3] / 2 - (bar[3] / 2 + DROP.gap + DROP.r[0]) * up, r1 = 16 + 16 * Math.min(1, up), r2 = r1 + (DROP.r[1] - r1) * Math.min(1, out) * (1 - .1 * fast(late)), x2 = 32 + (far - 32) * out;
  return { a: [right - 32, y, r1], b: [right - x2, y + (r1 - r2) * .16, r2], k: mix(DROP.join[0], DROP.join[1], soft(t, ...DROP.lets)), faces: seats.map(([x, d]) => { const seen = soft(x2, x - 15, x) * soft(t, .1, .4); return { x: right - x, on: seen, d: d * (.6 + .4 * seen) }; }) };
}

/** The line round one alone, which melts into nothing: its two round ends and what joins them, or a box with round corners. */
function lone(o: { box: Box; r?: number } | Drop | Drawn): string {
  const f = (...v: number[]): string => v.map((x) => +x.toFixed(2)).join(' ');
  if (!('a' in o)) { const [x, y, w0, h0] = o.box, r = Math.min(o.r ?? 1e3, w0 / 2, h0 / 2), to = (X: number, Y: number): string => `A${f(r, r)} 0 0 1 ${f(X, Y)}`; return `M${f(x + r, y)}L${f(x + w0 - r, y)}${to(x + w0, y + r)}L${f(x + w0, y + h0 - r)}${to(x + w0 - r, y + h0)}L${f(x + r, y + h0)}${to(x, y + h0 - r)}L${f(x, y + r)}${to(x + r, y)}Z`; }
  const [ax, ay, ar] = o.a, [bx, by, br] = o.b, h = Math.hypot(bx - ax, by - ay);
  if (h <= Math.abs(ar - br) + .01) { const [x, y, r] = ar >= br ? o.a : o.b; return `M${f(x - r, y)}A${f(r, r)} 0 1 1 ${f(x + r, y)}A${f(r, r)} 0 1 1 ${f(x - r, y)}Z`; }
  const vx = (bx - ax) / h, vy = (by - ay) / h, s = (ar - br) / h, c = Math.sqrt(1 - s * s), at = (x: number, y: number, r: number, side: 1 | -1): string => f(x + r * (vx * s - side * vy * c), y + r * (vy * s + side * vx * c));
  return `M${at(ax, ay, ar, -1)}L${at(bx, by, br, -1)}A${f(br, br)} 0 ${s < 0 ? 1 : 0} 1 ${at(bx, by, br, 1)}L${at(ax, ay, ar, 1)}A${f(ar, ar)} 0 ${s > 0 ? 1 : 0} 1 ${at(ax, ay, ar, -1)}Z`;
}

/** Whether any two of them stand so near that one reaches into the other: by the boxes round them, which is never too few. */
function close(parts: readonly ({ box: Box; r?: number } | Drop | Drawn)[]): boolean {
  const e = parts.map((o) => ('a' in o ? { k: o.k, x: Math.min(o.a[0] - o.a[2], o.b[0] - o.b[2]), y: Math.min(o.a[1] - o.a[2], o.b[1] - o.b[2]), r: Math.max(o.a[0] + o.a[2], o.b[0] + o.b[2]), b: Math.max(o.a[1] + o.a[2], o.b[1] + o.b[2]) } : { k: 10, x: o.box[0], y: o.box[1], r: o.box[0] + o.box[2], b: o.box[1] + o.box[3] }));
  return e.some((a, i) => e.slice(i + 1).some((b) => Math.hypot(Math.max(0, a.x - b.r, b.x - a.r), Math.max(0, a.y - b.b, b.y - a.b)) < Math.max(a.k, b.k)));
}
/** The line round all of them, melted where they are close, as an SVG path: walked in cells of `n` px (three, and the line between is off by less than a tenth of one), over what is far from the line at one step. */
export function outline(parts: readonly ({ box: Box; r?: number } | Drop | Drawn)[], n = 3): string {
  if (parts.length === 1 || !close(parts)) return parts.map(lone).join('');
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
