import type { CSSProperties } from 'react';
import { foldAlong, type Fold } from './fold.js';
import type { Turning, Way } from './turning.js';

/* Where each work of the Lounge stands in a turn (Leaves.tsx draws it): no DOM here, so it is read and tested alone. */

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Past this much of its way, or this fast (px per ms), a let-go turn goes on. */
const ON = .22, FLICK = .35;
/** How fast a push or a fade comes to rest, per ms: within a hair of it in a quarter of a second. */
const PULL = .03;

/** Where the work on stage stands once the list changed under it (`was`, the ids before): the same work where the new list has it, else the same place, or the last. */
export function stayOn(was: readonly string[], ids: readonly string[], at: number): number {
  const i = was[at] === undefined ? -1 : ids.indexOf(was[at]);
  return i >= 0 ? i : clamp(at, 0, Math.max(0, ids.length - 1));
}

/**
 * Which way a turn let go goes: 1 on, -1 back, 0 to where it was going. `went` is how far this finger carried it, of a whole
 * turn, never where the turn stands: one caught while it settles and let go again goes on settling. `v` is the finger's speed
 * (px per ms, on is negative). Drawn one way and flicked the other, it is taken back.
 */
export function letGo(went: number, v: number): 1 | -1 | 0 {
  const d = v < -FLICK ? 1 : v > FLICK ? -1 : went > ON ? 1 : went < -ON ? -1 : 0;
  return d * went < 0 ? 0 : d;
}

/**
 * A push or a fade on its way to rest: how far it still is `t` ms after it was let go `from` it, going at `v` (of a turn per
 * ms, away from rest is `from`'s sign). It leaves at the finger's own speed (a spring, critically damped); one flicked so hard that
 * it would swing past leaves at the most it can without.
 */
export function restOf(from: number, v: number, t: number): number {
  const most = PULL * Math.abs(from), speed = from < 0 ? Math.min(v, most) : Math.max(v, -most);
  return (from + (speed + PULL * from) * t) * Math.exp(-PULL * t);
}

/** Where a turn stands, from the place of a work (rel: -1 behind, 0 on stage, 1 next) and the way gone (s, -1 to 1). */
export function leafPose(kind: Turning, rel: number, s: number, way: Way, w: number, h: number): { style: CSSProperties; fold: Fold | null; under: boolean } | null {
  const ext = way === 'across' ? w : h, axis = way === 'across' ? 'X' : 'Y';
  if (kind === 'paper') {
    // Going on (s > 0) the work on stage folds away over the next; going back the one behind folds back over it.
    if (rel === 1) return s > 0 ? { style: { zIndex: 1 }, fold: null, under: true } : null;
    if (rel === -1) return s < 0 ? { style: { zIndex: 3 }, fold: foldAlong(w, h, 1 + s, way), under: false } : null;
    return s > 0 ? { style: { zIndex: 3 }, fold: foldAlong(w, h, s, way), under: false } : { style: { zIndex: s < 0 ? 1 : 2 }, fold: null, under: s < 0 };
  }
  if (kind === 'fade') {
    if (rel === 0) return { style: { zIndex: 1 }, fold: null, under: false };
    const o = rel === 1 ? clamp(s, 0, 1) : clamp(-s, 0, 1);
    return o > 0 ? { style: { zIndex: 2, opacity: o }, fold: null, under: false } : null;
  }
  // Push: edge to edge, the next pushing the one on stage on.
  const x = rel - s;
  if (Math.abs(x) >= 1) return null;
  return { style: { zIndex: 2 - Math.abs(rel), transform: `translate${axis}(${Math.round(x * ext * 10) / 10}px)` }, fold: null, under: false };
}

