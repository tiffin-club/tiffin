/*
 * The quick tap's ripple (owner 2026-12-20: the earlier wave read "too radial and too fast"; far from the finger it should be
 * felt more than seen, as a real ripple is). From the finger a short packet of about three sine crests runs out at one
 * steady speed, its wavelength widening a little as it goes, its height falling with distance and damping to about a third
 * at half way and a twentieth at the edge. It has no rim and no shade: the work's own picture bends by the water's slope
 * (membrane.ts draws it). The rail's icons rise in the ripple's order but not at its pace; the three beats leave with the three crests.
 * No DOM here: the numbers the shader, the rail and the tests share.
 */

/** How fast the packet runs, in CSS pixels a second: one speed all the way out. */
export const SPEED = 700;
/** The wavelength at the finger, in CSS pixels: three crests leave it a beat apart (feeling.ts BEAT_MS 220 at SPEED). */
export const LAMBDA = 154;
/** How much wider the wavelength is at the edge than at the finger (1.5 = half again). */
export const WIDEN = 0.5;
/** How many crests the packet carries. */
export const CRESTS = 3;
/** The packet's whole life, the shortest and the longest. */
export const WAVE_MIN = 1100, WAVE_MAX = 1400;
/** Its last part, in which it fades out wherever it is. */
export const WAVE_FADE = 220;
/** The most the picture is moved by the slope, in CSS pixels, at the finger. */
export const SHIFT = 9;
/** Within this of the finger the ripple grows from nothing: no point source. */
export const CORE = 24;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** The ripple's reach from a point in a box: to the box's farthest corner. */
export const reachOf = (x: number, y: number, w: number, h: number): number =>
  Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));

/** How long the ripple lives for a reach: the packet's tail reaches the edge, kept between WAVE_MIN and WAVE_MAX. */
export const durationOf = (reach: number): number =>
  Math.round(Math.min(WAVE_MAX, Math.max(WAVE_MIN, ((reach + 2 * LAMBDA) / SPEED) * 1000)));

/** The wavelength at a share x of the way out. */
export const lambdaAt = (x: number): number => LAMBDA * (1 + WIDEN * clamp01(x));

/** The height's fall with distance, a share x of the way out: spreading and damping, about .3 at half way, .05 at the edge. */
export const fallOf = (x: number): number => Math.exp(-3 * Math.max(0, x) ** 1.3);

/** The packet's envelope at r, t ms after the tap: about three crests about its middle, nothing ahead of its front. */
export function envelopeOf(r: number, t: number): number {
  const front = (SPEED * t) / 1000, mid = front - 1.5 * LAMBDA, w = 1.1 * LAMBDA;
  return Math.exp(-(((r - mid) / w) ** 2)) * (1 - smooth(front - 0.3 * LAMBDA, front, r));
}

/** The water's slope at r, as the picture's shift outward in CSS pixels (negative: inward), t ms after the tap. */
export function shiftAt(r: number, t: number, reach: number, life = durationOf(reach)): number {
  if (t < 0 || t >= life) return 0;
  const x = r / Math.max(1, reach), front = (SPEED * t) / 1000;
  const fade = 1 - smooth(life - WAVE_FADE, life, t);
  return SHIFT * fallOf(x) * smooth(0, CORE, r) * envelopeOf(r, t) * Math.cos((2 * Math.PI * (r - front)) / lambdaAt(x)) * fade;
}

/** When each crest leaves the finger, ms after the tap: the beats (feeling.ts). */
export const crestsLeave = (): number[] => Array.from({ length: CRESTS }, (_, i) => Math.round((i * LAMBDA * 1000) / SPEED));

/** Where a tap was on the screen: what the rail needs to rise in the ripple's order. */
export type Tap = { x: number; y: number };

/** From the rail's first icon to its last, in ms, wherever the tap was. */
export const RAIL_SPREAD = 100;

/** How long a card's rail takes to go, with its caption and shade (styles.css, 220ms): about as long as it took to come. */
export const RAIL_OUT_MS = 220;

/** When each of the rail's parts rises, ms after the tap: the nearest to the finger at once, the farthest RAIL_SPREAD later. Waiting
 *  for the crest itself (until 12-23) left the rail's glass empty for up to 1.4 s, and it read as loading. */
export function risesOf(tap: Tap, parts: readonly Tap[]): number[] {
  const far = parts.map((p) => Math.hypot(p.x - tap.x, p.y - tap.y)), near = Math.min(...far), span = Math.max(...far) - near;
  return far.map((d) => (span > 0 ? Math.round(((d - near) / span) * RAIL_SPREAD) : 0));
}

/** Where a picture lies in its card, as styles.css lays it: filling it from the top, or whole in its middle on a wide screen (the rest its tint). */
export function fitOf(cw: number, ch: number, iw: number, ih: number, whole: boolean): [number, number, number, number] {
  const k = whole ? Math.min(cw / iw, ch / ih) : Math.max(cw / iw, ch / ih);
  return [(cw - iw * k) / 2, whole ? (ch - ih * k) / 2 : 0, iw * k, ih * k];
}
