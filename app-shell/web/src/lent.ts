/*
 * One work, one frame, from the Lounge's grid to the whole screen and back (owner 12-28: its sound goes on without a break). An iframe
 * put elsewhere loads again, so the grid's card lends its frame: the reel's leaf for that work holds a hole (InPlace.tsx Hole), and
 * the frame, under the reel in the page's own order, is laid where the hole is, frame by frame (follow). Closed, it is in its card again.
 */
export interface Lent { /** The work's key among the Lounge's works. */ key: string; id: string; /** The slot of the card that lends. */ slot: HTMLElement; /** How far the leaf with the hole is from the screen. */ far: number }
let lent: Lent | null = null, hole: HTMLElement | null = null;
const heard = new Set<() => void>();
const say = (to: Lent | null): void => { lent = to; for (const f of heard) f(); };
export const lentNow = (): Lent | null => lent;
export const onLent = (f: () => void): (() => void) => { heard.add(f); return () => { heard.delete(f); }; };
/** The frame that is lent, as it is now: a new version of the work is a new frame in the same card. */
export const lentFrame = (): HTMLIFrameElement | null => lent?.slot.querySelector<HTMLIFrameElement>(':scope > .card-live') ?? null;
/** A card lends its frame as its work is opened, once the work has drawn in it. */
export const lend = (key: string, id: string, slot: HTMLElement): void => { if (slot.querySelector(':scope > .card-live[data-drawn]')) say({ key, id, slot, far: 0 }); };
export const holds = (el: HTMLElement | null): void => { hole = el; };
/** The leaf says where it is now. */
export const lentAt = (far: number): void => { if (lent && lent.far !== far) say({ ...lent, far }); };
/** Given back: the frame lies in its card as its card has it. */
export function endLent(): void {
  if (!lent) return;
  const f = lentFrame(), strip = lent.slot.closest<HTMLElement>('.strip');
  if (f) for (const k of ['left', 'top', 'width', 'height', 'rotate', 'scale'] as const) f.style.removeProperty(k);
  strip?.style.removeProperty('clip-path'); hole = null; last = ''; say(null);
}
/** The work's frame that has the reel's screen: its own, or the one lent to it. */
export const reelFrame = (): HTMLIFrameElement | null => (document.querySelector('.reel .leaf[data-rel="0"] .card-hole') ? lentFrame() : document.querySelector<HTMLIFrameElement>('.reel .leaf[data-rel="0"] iframe'));

let last = '';
const px = (n: number): string => `${Math.round(n * 100) / 100}px`;
/** Lays the frame where the hole is now: its size as the hole is laid out, its middle, turn and scale as the hole is seen; nothing of it past the reel's own edge. */
export function follow(): void {
  const f = lentFrame(), strip = lent?.slot.closest<HTMLElement>('.strip'), leaf = hole?.parentElement, reel = hole?.closest<HTMLElement>('.reel');
  if (!lent || !f || !strip || !hole || !leaf || !reel) return;
  const r = hole.getBoundingClientRect(), p = leaf.getBoundingClientRect(), o = lent.slot.getBoundingClientRect(), b = reel.getBoundingClientRect(), s = strip.getBoundingClientRect(), c = getComputedStyle(hole);
  const w = hole.offsetWidth, h = hole.offsetHeight, sx = p.width / (leaf.offsetWidth || 1), sy = p.height / (leaf.offsetHeight || 1);
  const own = c.transform === 'none' ? [1, 0, 0, 1] : (/matrix\(([^)]+)\)/.exec(c.transform)?.[1] ?? '1,0,0,1').split(',').map(Number), turn = (parseFloat(c.rotate) || 0) * Math.PI / 180, k = parseFloat(c.scale) || 1;
  const at = (x: number, y: number): [number, number] => { const q = x * k, u = y * k; return [(q * Math.cos(turn) - u * Math.sin(turn)) * sx, (q * Math.sin(turn) + u * Math.cos(turn)) * sy]; };
  const [a, m] = at(own[0]!, own[1]!), [n, d] = at(own[2]!, own[3]!), round = (parseFloat(getComputedStyle(reel).borderTopLeftRadius) || 0) * (b.width / (reel.offsetWidth || 1));
  const css = { left: px(r.x + r.width / 2 - o.x - w / 2), top: px(r.y + r.height / 2 - o.y - h / 2), width: `${w}px`, height: `${h}px`, rotate: `${Math.round(Math.atan2(m, a) * 57295.78) / 1000}deg`, scale: `${Math.hypot(a, m).toFixed(5)} ${Math.hypot(n, d).toFixed(5)}` };
  const clip = `inset(${px(b.top - s.top)} ${px(s.right - b.right)} ${px(s.bottom - b.bottom)} ${px(b.left - s.left)} round ${px(round)})`, now = JSON.stringify([css, clip]);
  if (f.hasAttribute('data-drawn') !== hole.hasAttribute('data-drawn')) hole.toggleAttribute('data-drawn');
  if (f.hasAttribute('data-focus') !== hole.hasAttribute('data-taken')) hole.toggleAttribute('data-taken');
  if (now === last && f.style.width) return;
  last = now; Object.assign(f.style, css); strip.style.clipPath = clip;
}
