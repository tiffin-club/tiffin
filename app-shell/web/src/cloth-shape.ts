/* The cloth's own numbers (cloth.ts): how it falls, how its hem hangs and when a pull lets it go up. No DOM. */
/** Down, up, and how much of a small window put away stays in sight. */
export const FALL = 560, LIFT = 440, SEEN = 28;
/** Pulled up this far, or this fast (px/s), it is let go up; short of both it comes back in BACK ms. */
const PULLED = 72, FAST = 500;
export const BACK = 320, SLOP = 8;

/** `hem`: what came back shows at the edge only, as a band or as its light; `news`: it is open (News.tsx). */
export type Kind = 'paste' | 'film' | 'song' | 'hem' | 'news';
export type Screen = 'small' | 'mid' | 'side';
export interface Shape { H: number; B: number; S: number; N: number }
/** How far down its hem hangs at u, from -1 at the left to 1 at the right: it bows, and scallops between its ribs while it moves. */
export const hem = (u: number, o: Shape): number => { const a = ((((u * .5 + .5) * o.N) % 1) * 2) - 1; return o.H - o.B * u * u - o.S * (1 - a * a); };
/** It starts softly and lands without going past. */
export const swell = (t: number): number => (1 - (1 + 9 * t) * Math.exp(-9 * t)) / (1 - 10 * Math.exp(-9));
export const part = (x: number, a: number, b: number): number => Math.min(1, Math.max(0, (x - a) / (b - a)));
/** What a pull let go of does: `d` px from where it hangs (up is negative), `v` px/s. */
export const lifted = (d: number, v: number): boolean => d < -PULLED || v < -FAST;

/** How deep the hem bows at rest. */
export const restOf = (kind: Kind | null, s: Screen, W: number): number => (kind === 'hem' || kind === 'news' ? (s === 'small' ? 14 : kind === 'hem' ? 24 : 40) : s === 'small' ? (kind === 'film' ? 0 : 14) : kind === 'paste' ? Math.round(W * .078) : kind === 'film' ? (s === 'side' ? 44 : 0) : 32);

/** What came back: how far down it shows, how much of it stays as light, and its times in ms. */
export const HEM = { lit: 18, band: { small: 104, mid: 104, side: 88 }, down: 520, stay: 4200, up: 420, open: 560, swell: 1400 } as const;
/** The band, and its words clear of a phone's own clock and camera (`safe`, px): they take the lowest 64 of it. */
export const fitsBand = (s: Screen, safe: number): number => Math.max(HEM.band[s], Math.round(safe) + 64);
/** How much of its way down the app goes along with the cloth: none while only the light is there. */
export const shift = (kind: Kind | null, h: number): number => (kind === 'hem' ? part(h, HEM.lit, HEM.band.side) : 1);
/** How far the words of the band are there. */
export const shows = (h: number): number => part(h, HEM.lit + 16, HEM.band.side - 6);
/** How far down the light is pressed: a thumb's width, or a mouse's. Over a work that fills the screen the work is pressed first: only the light's own strip is left, or the clock's, where no work has anything to press. */
export const reach = (over: boolean, mouse: boolean, safe: number): number => (over ? Math.max(HEM.lit, safe) : mouse ? 28 : Math.max(44, safe));
/** The clearest colour of a picture (its pixels, 0 to 255) as light (0 to 1): as clear as it gets, and never a dark one. */
export function vividOf(px: ArrayLike<number>): [number, number, number] {
  const m = new Map<number, number[]>();
  for (let i = 0; i + 2 < px.length; i += 4) {
    const r = px[i]!, g = px[i + 1]!, b = px[i + 2]!, s = Math.max(r, g, b) - Math.min(r, g, b); if (s < 40) continue;
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5), e = m.get(k) ?? [0, 0, 0, 0, 0]; e[0]! += r; e[1]! += g; e[2]! += b; e[3]!++; e[4]! += s * s; m.set(k, e);
  }
  const e = [...m.values()].sort((x, y) => y[4]! - x[4]!)[0], c = e ? [e[0]! / e[3]! / 255, e[1]! / e[3]! / 255, e[2]! / e[3]! / 255] : [.24, .24, .24], hi = Math.max(...c), lo = Math.min(...c) * .6;
  return c.map((v) => .14 + .86 * (v - lo) / Math.max(.02, hi - lo)) as [number, number, number];
}
