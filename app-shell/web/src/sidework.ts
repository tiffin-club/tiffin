import type { Line, LineNode } from './api.js';
import { GL } from './glass.js';

/*
 * A work on a wide screen (Beside.tsx): it fills the left of the screen, and what there is to know of it stands on the right, on one colour
 * taken from its picture. Where everything stands, that colour, and how the cards of its family lie. No DOM.
 */

/** Wide enough for both, and lying: the web, a tablet or an unfolded phone on its side. */
export const sideOf = (w: number, h: number): boolean => w >= 700 && w > h;
export const SIDE = '(min-width: 700px) and (min-aspect-ratio: 1001/1000)';

export interface Seat { big: boolean; /** From the edge. */ e: number; /** The round buttons, and the ones at the foot. */ b: number; h: number; /** Where the words begin, and how wide they are. */ x: number; w: number; /** The least they stand from the top. */ head: number; /** How wide the slides of a work stand. */ sheet: number; /** Where the buttons at the foot begin. */ foot: number; /** On a screen with room to spare, the width of a second column beside the words: the versions, the family and what people say. */ two?: number }
/** As much room as two columns need, and what lies between them (styles.css, .beside[data-two]). */
export const TWO_FROM = 760, GAP = 48;
export function seatOf(W: number, H: number, /** A work of slides: it has more of the width. */ slides = false): Seat {
  const big = W >= 1200, e = big ? 40 : 24, b = Math.round((big ? 56 : 48) * GL.q), h = Math.round((big ? 60 : 56) * GL.q), tall = H - 2 * (big ? 50 : 40), cut = Math.round(Math.round(Math.min(tall * .8, W * .46)) * .81);
  const x = (big ? 224 : e + b + 60) + cut;
  const sheet = Math.min(W - 2 * e - 48 - Math.round(Math.min(400, W * .33)), Math.round((H - 28 - b - 20 - 28) / 1.72 * 16 / 9)); if (slides) return { big, e, b, h, sheet, x: e + sheet + 48, w: Math.min(568, W - 2 * e - sheet - 48), head: big ? 48 : 28, foot: H - 28 - h };
  const room = W - x - 2 * e, seat = { big, e, b, h, sheet, x, head: big ? 48 : 28, foot: H - 28 - h };
  if (big && room >= TWO_FROM) { const w = Math.min(1120, room), two = Math.min(440, Math.round((w - GAP) * .44)); return { ...seat, w, two }; }
  return { ...seat, w: Math.min(568, W - x - (big ? 120 : e)) };
}

/** Where the picture gives way to the colour, in parts of the picture's width. */
const FROM = .727, TO = .935, STEPS = 8;
export const meltOf = (ground: string, from = FROM, to = TO): string => `linear-gradient(90deg, ${Array.from({ length: STEPS + 1 }, (_, i) => { const t = i / STEPS; return `rgb(from ${ground} r g b / ${+(t * t * (3 - 2 * t)).toFixed(3)}) ${+((from + (to - from) * t) * 100).toFixed(2)}%`; }).join(', ')})`;

export const lum = (c: readonly number[]): number => { const [r, g, b] = c.map((x) => (x / 255 <= .03928 ? x / 255 / 12.92 : ((x / 255 + .055) / 1.055) ** 2.4)) as [number, number, number]; return .2126 * r + .7152 * g + .0722 * b; };
export interface Ground { c: string; ink: '#161614' | '#fff' }
/** Moved only as far as words on it need, 7 to 1. */
export function standsOn(rgb: readonly number[]): Ground {
  let c = [...rgb]; const up = lum(c) > .179;
  for (let i = 0; i < 80 && (up ? lum(c) < .42 : lum(c) > .094); i++) c = c.map((x) => (up ? x + (255 - x) * .04 : x * .96));
  return { c: `rgb(${c.map((x) => Math.round(x)).join(' ')})`, ink: up ? '#161614' : '#fff' };
}
/** The clearest colour of these pixels (a soft copy of the picture, glass.ts softOf); a plain grey where they have none. */
export function clearestOf(px: ArrayLike<number>): Ground {
  const m = new Map<number, [number, number, number, number, number]>();
  for (let i = 0; i + 3 < px.length; i += 4) {
    const r = px[i]!, g = px[i + 1]!, b = px[i + 2]!, s = Math.max(r, g, b) - Math.min(r, g, b); if (s < 40) continue;
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5), e = m.get(k) ?? [0, 0, 0, 0, 0];
    e[0] += r; e[1] += g; e[2] += b; e[3]++; e[4] += s * s; m.set(k, e);
  }
  const e = [...m.values()].sort((x, y) => y[4] - x[4])[0];
  return standsOn(e ? [e[0] / e[3], e[1] / e[3], e[2] / e[3]] : [60, 60, 60]);
}

/** Cards side by side while they fit, over each other when they do not. Of hundreds not each has a card, but each can be pointed at. */
export interface Hand { n: number; w: number; h: number; /** From one to the next. */ p: number; end: number; cards: number[] }
export function handOf(n: number, w: number, W: number): Hand {
  const p = n > 1 ? Math.min(w + 8, (W - w) / (n - 1)) : 0, N = Math.min(n, Math.floor((W - w) / 7) + 1);
  return { n, w, h: w * 1.25, p, end: p * (n - 1) + w, cards: Array.from({ length: N }, (_, j) => (N === n ? j : Math.round(j * (n - 1) / (N - 1)))) };
}
/** Which one lies under this place of a hand. */
export const underOf = (h: Hand, x: number): number => Math.max(0, Math.min(h.n - 1, h.p ? Math.floor(x / h.p) : 0));

/** Where a card of the hand stands while it is parted at one of them: those before it show their left edge, those after it their right edge, and beside it they give way the most. */
export function partedAt(h: Hand, j: number, f: number, a: number): { x: number; y: number; z: number } {
  const n = h.n - 1, one = n / Math.max(1, h.cards.length - 1), d = j - f, far = Math.abs(d), end = d > 0 ? n - f : f, z = d > 0 ? 2 * n - j : j;
  const by = end <= 0 ? 0 : Math.max(0, Math.min(h.w * .42, end * h.p * .6, h.w - h.p)) * a;
  return by ? { x: Math.sign(d) * by * (1 - Math.exp(-far / one / 3)) * (1 - far / end), y: -4 * a * Math.exp(-((far / one) ** 2) / 8), z } : { x: 0, y: 0, z };
}

export interface Kin { /** Its versions, the first of them first. */ versions: LineNode[]; /** What others made of it, by the version each began from. */ spins: { n: LineNode; of: number }[]; /** The work it began from. */ org: LineNode | null; /** Every spin-off there is, told of or not. */ made: number }
/** What a line says of one work: the rest of the line is for the whole line's own screen. */
export function kinOf(line: Pick<Line, 'nodes' | 'more'> | null, page: string): Kin {
  const versions = (line?.nodes ?? []).filter((n) => n.page_id === page && !n.gone).sort((a, b) => (a.version ?? Infinity) - (b.version ?? Infinity) || 0);
  const all = (line?.nodes ?? []).filter((n) => n.page_id === page), at = new Map(all.map((n) => [n.handle, n]));
  const spins = (line?.nodes ?? []).filter((n) => n.page_id !== page && n.made_from !== null && at.has(n.made_from)).map((n) => {
    const from = at.get(n.made_from!)!, i = versions.indexOf(from);
    return { n, of: i >= 0 ? i : Math.max(0, versions.findLastIndex((v) => (v.version ?? 0) < (from.version ?? 0))) };
  }).sort((a, b) => a.of - b.of || (a.n.at ?? 0) - (b.n.at ?? 0));
  // A spin-off of more than one version is told as it plays now.
  const now = spins.map((s) => ({ ...s, n: (line?.nodes ?? []).find((n) => n.page_id === s.n.page_id && n.current) ?? s.n }));
  const began = all.find((n) => n.made_from !== null)?.made_from, org = began ? (line?.nodes ?? []).find((n) => n.handle === began && n.page_id !== page && !n.gone) ?? null : null;
  return { versions, spins: now, org, made: now.length + (org || began ? 0 : line?.more ?? 0) };
}

/** The band from each version to what came of it, as wide as it is much. */
export function bandsOf(v: Hand, s: Hand, of: readonly number[], ox: number, sx: number, G: number): { i: number; d: string }[] {
  return Array.from({ length: v.n }, (_, i) => i).flatMap((i) => {
    const a = of.indexOf(i), b = of.lastIndexOf(i); if (a < 0) return [];
    const x = ox + v.p * i, whole = i === v.n - 1 || v.p >= v.w, x0 = x + (whole ? v.w * .2 : 1), x1 = x + (whole ? v.w * .8 : Math.max(3, v.p - 1)), y0 = sx + s.p * a + 1, y1 = sx + s.p * b + (b === s.n - 1 || s.p >= s.w ? s.w : Math.max(3, s.p)) - 1;
    return [{ i, d: `M${x0} 0C${x0} ${G * .6} ${y0} ${G * .4} ${y0} ${G}L${y1} ${G}C${y1} ${G * .4} ${x1} ${G * .6} ${x1} 0Z` }];
  });
}

/** A picture seen through the veil, in place: its colours made stronger, then nearly white or two thirds darker. */
export function veilOf(px: Uint8ClampedArray, light: boolean): void {
  for (let i = 0; i < px.length; i += 4) {
    const l = px[i]! * .3 + px[i + 1]! * .59 + px[i + 2]! * .11;
    for (let k = 0; k < 3; k++) { const v = l + (px[i + k]! - l) * 1.7; px[i + k] = light ? v * .12 + 255 * .88 : v * .38; }
  }
}

/** Where a work stands on the screen, and how round it is. */
export interface Bounds { x: number; y: number; w: number; h: number; r: number }
export const boundsOf = (e: Element): Bounds => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height, r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 }; };
let going: Animation | null = null;
/** The same, where it is laid out, though it, or what it lies in, is on a way just now. */
export function laidAt(e: Element): Bounds {
  const k = going?.effect instanceof KeyframeEffect ? going.effect : null, on = k?.target ?? null;
  if (k) k.target = null;
  const at = boundsOf(e); if (k) k.target = on; return at;
}
/** Out of its card it is there early and settles; to the whole screen, and back, it starts softly. Neither goes past where it ends. */
export const WAYS = { open: { ms: 380, on: (t: number) => 1 - (1 - t) ** 4 }, whole: { ms: 400, on: swell }, back: { ms: 380, on: swell } } as const;
function swell(t: number): number { return (1 - (1 + 9 * t) * Math.exp(-9 * t)) / (1 - 10 * Math.exp(-9)); }
/** On an upright screen a work is one page all the way: laid out as the whole screen has it, in its card, on its own screen (styles.css `--fit`) and on the whole one, and seen from its top. */
export const fromTop = (): boolean => typeof innerWidth === 'number' && !sideOf(innerWidth, innerHeight);
/** `el`, laid out at `laid`, is seen going from one place to the other; whatever was on its way is there. */
export function goes(el: HTMLElement, from: Bounds, to: Bounds, laid: Bounds, way: keyof typeof WAYS, fill: FillMode = 'none'): Animation {
  const N = 24, top = fromTop(), { ms, on } = WAYS[way], mix = (a: number, b: number, k: number): number => a + (b - a) * k;
  going?.cancel();
  return going = el.animate(Array.from({ length: N + 1 }, (_, i) => { const k = on(i / N); return { ...growFrom({ x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), w: mix(from.w, to.w, k), h: mix(from.h, to.h, k), r: mix(from.r, to.r, k) }, laid, top), transformOrigin: '50% 50%', /* It is cut at its own edge all the way, so its shadow is not seen: not painted either, where it would be at every step. */ boxShadow: 'none' }; }), { duration: ms, fill });
}

let left: HTMLElement[] = [];
/** The buttons of its own screen as that is taken away: where the work goes on to the whole one, they fade for the eye alone. */
export function leaves(root: HTMLElement | null, which: string): void {
  if (!root) return;
  const seen = root.cloneNode(false) as HTMLElement; seen.setAttribute('aria-hidden', 'true'); seen.inert = true; seen.style.animation = 'none'; seen.style.pointerEvents = 'none';
  for (const e of root.querySelectorAll(which)) { const c = e.cloneNode(true) as HTMLElement; c.style.pointerEvents = 'none'; c.style.background = getComputedStyle(e).backgroundColor; c.style.color = getComputedStyle(e).color; seen.append(c); }
  left = [seen]; queueMicrotask(() => { left = []; });
}
/** What stands round a work as it goes: out of its card its buttons grow in with it; to the whole screen, the ground it stood on stays until it has all but filled it, and the buttons that are new come once it all but has. */
export function dresses(way: 'open' | 'whole', fresh: string): void {
  if (way === 'whole') for (const f of document.querySelectorAll<HTMLElement>('.face[data-on]')) { const g = getComputedStyle(f), was = g.getPropertyValue('--deep'); f.animate([{ backgroundColor: was }, { backgroundColor: was, offset: .5 }, { backgroundColor: g.backgroundColor }], WAYS.whole.ms); }
  if (way === 'whole') for (const e of left.splice(0)) { document.querySelector('.app')?.append(e); void e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 125, fill: 'forwards' }).finished.catch(() => undefined).then(() => e.remove()); }
  for (const b of document.querySelectorAll<HTMLElement>(fresh)) {
    if (way === 'whole') b.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 190, duration: 190, fill: 'backwards' });
    else { b.animate([{ opacity: 0 }, { opacity: 1 }], 100); b.animate([{ scale: .55 }, { scale: 1 }], { duration: WAYS.open.ms, easing: 'cubic-bezier(.165, .84, .44, 1)' }); }
  }
}

/** The way a work grows from one place to another on the screen: it covers the first as a picture covers a card, by its middle or from its top, cut to it, and ends whole. */
export function growFrom(from: { x: number; y: number; w: number; h: number; r: number }, to: { x: number; y: number; w: number; h: number }, top = false): { transform: string; clipPath: string } {
  const s = Math.max(from.w / to.w, from.h / to.h), x = from.x + from.w / 2 - (to.x + to.w / 2), y = from.y + (top ? to.h * s : from.h) / 2 - (to.y + to.h / 2), cx = Math.max(0, (to.w - from.w / s) / 2), cy = Math.max(0, (to.h - from.h / s) / 2), n = (v: number): number => Math.round(v * 100) / 100;
  return { transform: `translate(${n(x)}px, ${n(y)}px) scale(${Math.round(s * 1e4) / 1e4})`, clipPath: `inset(${top ? 0 : n(cy)}px ${n(cx)}px${top ? ` ${n(2 * cy)}px` : ''} round ${n(from.r / s)}px)` };
}
