import { fromTop } from './sidework.js';

/*
 * One work, one frame, from the Lounge's grid to the whole screen and back (owner 12-28: its sound goes on without a break). An iframe
 * put elsewhere loads again, so the grid's card lends its frame: the reel's leaf for that work holds a hole (InPlace.tsx Hole), and
 * the frame, under the reel in the page's own order, is laid where the hole is, frame by frame (follow). Closed, it is in its card again.
 */
export interface Lent { /** The work's key among the Lounge's works. */ key: string; id: string; /** The slot of the card that lends. */ slot: HTMLElement; /** How far the leaf with the hole is from the screen. */ far: number; /** It has drawn, or has given way (InPlace.tsx): only then do the works beside it begin. */ stands: boolean }
let lent: Lent | null = null, hole: HTMLElement | null = null;
const heard = new Set<() => void>();
const say = (to: Lent | null): void => { lent = to; for (const f of heard) f(); };
export const lentNow = (): Lent | null => lent;
export const onLent = (f: () => void): (() => void) => { heard.add(f); return () => { heard.delete(f); }; };
/** The frame that is lent, as it is now: a new version of the work is a new frame in the same card. */
export const lentFrame = (): HTMLIFrameElement | null => lent?.slot.querySelector<HTMLIFrameElement>(':scope > .card-live') ?? null;
/** A card lends its frame as its work is opened. One still on its way goes on loading where it is: taken down and made anew, it began again from nothing. */
export const lend = (key: string, id: string, slot: HTMLElement): void => { const f = slot.querySelector(':scope > .card-live'); if (f) say({ key, id, slot, far: 0, stands: f.hasAttribute('data-drawn') }); };
export const holds = (el: HTMLElement | null): void => { hole = el; };
/** The leaf says where it is now. */
export const lentAt = (far: number): void => { if (lent && lent.far !== far) say({ ...lent, far }); };
export const lentStands = (stands: boolean): void => { if (lent && lent.stands !== stands) say({ ...lent, stands }); };
/** Given back: the frame lies in its card as its card has it. */
export function endLent(): void {
  if (!lent) return;
  const f = lentFrame(), strip = lent.slot.closest<HTMLElement>('.strip');
  if (f) for (const k of ['left', 'top', 'width', 'height', 'rotate', 'scale', 'clip-path', 'visibility'] as const) f.style.removeProperty(k);
  strip?.style.removeProperty('clip-path'); hole = null; last = ''; say(null);
}
/** The work's frame that has the reel's screen: its own, or the one lent to it. */
export const reelFrame = (): HTMLIFrameElement | null => (document.querySelector('.reel .leaf[data-rel="0"] .card-hole') ? lentFrame() : document.querySelector<HTMLIFrameElement>('.reel .leaf[data-rel="0"] iframe'));

/**
 * On its way between the grid's card and the reel the work stays laid out as the place it leaves has it: 0, seen from its top as in the card; 1, its
 * middle in the middle. Laid out anew it draws itself anew, whole, and on a phone nothing else moves meanwhile: that is for when it is there.
 */
let drift: { way: Animation; on: (t: number) => number; /** Home into its card: its size as it leaves, for the reel is laid out as the whole screen from the press on. */ was: { w: number; h: number } | null } | null = null;
export const drifts = (way: Animation, on: (t: number) => number, home = false): void => { const s = home ? lentFrame()?.style : null, w = parseFloat(s?.width ?? ''), h = parseFloat(s?.height ?? ''); drift = { way, on, was: w && h ? { w, h } : null }; };
const drifted = (): number | null => { const t = drift?.way.effect?.getComputedTiming().progress; if (typeof t !== 'number') { drift = null; return null; } return drift!.on(t); };

let last = '';
const px = (n: number): string => `${Math.round(n * 100) / 100}px`;
/** What of a box is seen through its own clip as it goes (sidework.ts), on the screen. */
function seenOf(e: HTMLElement, q: DOMRect): { l: number; t: number; r: number; b: number; round: number } {
  const c = getComputedStyle(e), k = q.width / (e.offsetWidth || 1), m = /^inset\(([^r)]*)(?:round ([\d.]+))?/.exec(c.clipPath), n = (m?.[1] ?? '').trim().split(/\s+/).map((x) => (parseFloat(x) || 0) * k), [t = 0, r = t, b = t, l = r] = n;
  return { l: q.left + l, t: q.top + t, r: q.right - r, b: q.bottom - b, round: (m?.[2] ? parseFloat(m[2]) : parseFloat(c.borderTopLeftRadius) || 0) * k };
}
/** Lays the frame where the hole is now: its size as the hole is laid out, its middle, turn and scale as the hole is seen; nothing of it past the reel's own edge. */
export function follow(): void {
  const f = lentFrame(), strip = lent?.slot.closest<HTMLElement>('.strip'), leaf = hole?.parentElement, reel = hole?.closest<HTMLElement>('.reel');
  if (!lent || !f || !strip || !hole || !leaf || !reel) return;
  const r = hole.getBoundingClientRect(), p = leaf.getBoundingClientRect(), o = lent.slot.getBoundingClientRect(), b = reel.getBoundingClientRect(), s = strip.getBoundingClientRect(), c = getComputedStyle(hole);
  let w = hole.offsetWidth, h = hole.offsetHeight, mx = r.x + r.width / 2, my = r.y + r.height / 2; const sx = p.width / (leaf.offsetWidth || 1), sy = p.height / (leaf.offsetHeight || 1);
  const own = c.transform === 'none' ? [1, 0, 0, 1] : (/matrix\(([^)]+)\)/.exec(c.transform)?.[1] ?? '1,0,0,1').split(',').map(Number), turn = (parseFloat(c.rotate) || 0) * Math.PI / 180, k = parseFloat(c.scale) || 1;
  const at = (x: number, y: number): [number, number] => { const q = x * k, u = y * k; return [(q * Math.cos(turn) - u * Math.sin(turn)) * sx, (q * Math.sin(turn) + u * Math.cos(turn)) * sy]; };
  let [a, m] = at(own[0]!, own[1]!), [n, d] = at(own[2]!, own[3]!); const slot = hole.closest<HTMLElement>('.slot');
  // What is seen of it: of the reel, and of its own place in it as that grows.
  const e = seenOf(reel, b), v = slot ? seenOf(slot, slot.getBoundingClientRect()) : e, t = { l: Math.max(e.l, v.l), t: Math.max(e.t, v.t), r: Math.min(e.r, v.r), b: Math.min(e.b, v.b), round: Math.max(e.round, v.round) };
  const k0 = Math.atan2(m, a) || lent.far ? null : drifted(), v0 = (n: string): number => parseFloat(lent!.slot.style.getPropertyValue(n)), card = k0 === null ? null : drift?.was ?? (v0('--fw') && v0('--fh') ? { w: v0('--fw'), h: v0('--fh') } : null);
  if (card) {
    const s0 = Math.max((t.r - t.l) / card.w, (t.b - t.t) / card.h); w = card.w; h = card.h; a = d = s0; m = n = 0;
    mx = (t.l + t.r) / 2; my = t.t + (fromTop() ? 0 : (t.b - t.t - h * s0) / 2 * k0!) + h * s0 / 2;
  }
  const css = { left: px(mx - o.x - w / 2), top: px(my - o.y - h / 2), width: `${w}px`, height: `${h}px`, rotate: `${Math.round(Math.atan2(m, a) * 57295.78) / 1000}deg`, scale: `${Math.hypot(a, m).toFixed(5)} ${Math.hypot(n, d).toFixed(5)}`, /* Turned from and at rest, its leaf is put away, and it with it: it lies under nothing. */ visibility: hole.closest<HTMLElement>('.leaf')?.style.visibility ?? '' };
  // On its way home the grid is seen around it, and it is cut by itself; until then nothing of the grid is seen, and a work on its side is cut upright.
  const home = strip.hasAttribute('data-homes'), k1 = Math.hypot(a, m) || 1, k2 = Math.hypot(n, d) || 1, l0 = mx - w * k1 / 2, t0 = my - h * k2 / 2;
  const own2 = `inset(${px((t.t - t0) / k2)} ${px((l0 + w * k1 - t.r) / k1)} ${px((t0 + h * k2 - t.b) / k2)} ${px((t.l - l0) / k1)} round ${px(t.round / k1)})`;
  const clip = home ? '' : `inset(${px(t.t - s.top)} ${px(s.right - t.r)} ${px(s.bottom - t.b)} ${px(t.l - s.left)} round ${px(t.round)})`, now = JSON.stringify([css, clip, home && own2]);
  if (f.hasAttribute('data-drawn') !== hole.hasAttribute('data-drawn')) hole.toggleAttribute('data-drawn');
  if (f.hasAttribute('data-focus') !== hole.hasAttribute('data-taken')) hole.toggleAttribute('data-taken');
  if (now === last && f.style.width) return;
  last = now; Object.assign(f.style, css); f.style.clipPath = home ? own2 : ''; strip.style.clipPath = clip;
}
