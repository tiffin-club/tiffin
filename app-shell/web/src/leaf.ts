import type { CSSProperties } from 'react';
import { foldAlong, type Fold } from './fold.js';
import type { Turning, Way } from './turning.js';

/* Where each work of the Lounge stands in a turn (Leaves.tsx draws it): no DOM here, so it is read and tested alone. */

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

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

