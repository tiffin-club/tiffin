import { createElement as h, type CSSProperties, type ReactElement } from 'react';

/** The panels of its canopy, each hinged at the apex, sixty degrees apart (styles.css: .brolly). */
export const RIBS = 6;

/**
 * The agent writing, as an umbrella: it turns about its own shaft, folds shut and opens again. Real 3D, not a flat
 * spin: each rib is a panel hinged at the apex, under a perspective. It says the state by its motion alone.
 * (A .ts file: the tests that hold it are checked without JSX.)
 */
export function Brolly(): ReactElement {
  // Drawn, not cut out of a box: twelve cut faces in 3D are drawn again each frame, and a list pulled down fell behind the finger.
  const side = (of: 'rib-out' | 'rib-in'): ReactElement => h('svg', { className: of, viewBox: '0 0 28 24' }, h('path', { d: 'M14 0 28 24 14 22.32 0 24z' }));
  const ribs = Array.from({ length: RIBS }, (_, k) => h('b', { key: k, style: { '--k': k } as CSSProperties }, h('i', null, side('rib-out'), side('rib-in'))));
  return h('span', { className: 'brolly', 'aria-hidden': true }, h('span', { className: 'turn' }, h('span', { className: 'shaft' }), h('span', { className: 'hook' }), ribs));
}
