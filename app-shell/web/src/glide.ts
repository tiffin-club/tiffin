import { stepsOf, way, type Spring, type Way } from './motion.js';

/*
 * What goes in and out keeps how it goes: where it is and how fast, at any moment. Taken up in the middle, by a press or a finger, it goes on
 * from there at the speed it has, and never from the place it was bound for (DESIGN.md 8).
 */
type Going = { w: Way; t0: number; ms: number; a: Animation };
const going = new WeakMap<Element, Going>();
const now = (): number => performance.now();

/** How far off its place it is drawn, in px: what its own style and whatever moves it come to. */
export function offOf(el: Element): [x: number, y: number] {
  const s = getComputedStyle(el), m = s.transform && s.transform !== 'none' ? new DOMMatrix(s.transform) : null, t = s.translate && s.translate !== 'none' ? s.translate.split(' ').map((v, i) => (parseFloat(v) || 0) * (v.endsWith('%') ? (i ? (el as HTMLElement).offsetHeight : (el as HTMLElement).offsetWidth) / 100 : 1)) : [];
  return [(t[0] ?? 0) + (m?.m41 ?? 0), (t[1] ?? 0) + (m?.m42 ?? 0)];
}
/** Its speed, px a second; 0 where it rests. */
export const speedOf = (el: Element): number => { const g = going.get(el), at = g ? now() - g.t0 : 0; return g && at < g.ms ? g.w.speed(at) : 0; };
/** On its way now. */
export const moves = (el: Element): boolean => going.has(el);
/** It stops being moved; where it is then is its style's to say. */
export function still(el: Element): void { going.get(el)?.a.cancel(); going.delete(el); }

/** Sent from one place to another along one way, setting out at a speed. `held`: it never goes past this side of 0. */
export function glide(el: HTMLElement, axis: 'x' | 'y', from: number, to: number, spring: Spring & { ms: number }, v0 = 0, held: (at: number) => number = (v) => v): Animation {
  still(el);
  const w = way(from, to, spring, v0), steps = stepsOf(w, to, spring.ms).map(held), a = el.animate({ translate: steps.map((v) => (axis === 'x' ? `${v}px 0` : `0 ${v}px`)) }, { duration: spring.ms });
  const g = { w, t0: now(), ms: spring.ms, a }; going.set(el, g); a.onfinish = () => { if (going.get(el) === g) going.delete(el); };
  return a;
}
