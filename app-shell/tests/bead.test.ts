import { expect, it } from 'vitest';
import { BEAD, beadAt, beadLook, beadShape, beadTo } from '../web/src/bead.js';

it('its front leaves first and it is drawn long and thin, then sits in the new place', () => {
  const b = beadTo(2, beadAt(0), 1000);
  // The frames it is held to were drawn 10 ms after the press was let go.
  for (const [ms, back, front, w, h] of [[0, 0, 0, 65.2, 44], [30, .21, .589, 89.8, 40.3], [79, .903, 1.633, 112.8, 37]] as const) {
    expect(b.left.at(ms)).toBeCloseTo(back, 1); expect(b.right.at(ms)).toBeCloseTo(front, 1);
    const s = beadShape(b, ms); expect(Math.abs(s.wide * 65.2 - w)).toBeLessThan(1.5); expect(Math.abs(s.tall * 44 - h)).toBeLessThan(.5);
  }
  expect(beadShape(b, 420).wide).toBeCloseTo(1, 1); expect(beadLook({ x: 2, wide: 1, tall: 1 }, 5)).toEqual({ left: 'calc(4px + (100% - 8px) * 0.40000)', width: 'calc((100% - 8px) * 0.20000)', transform: 'scaleY(1.0000)' });
});
it('going back, the other end leaves first', () => { const b = beadTo(0, beadAt(2), 0); expect(b.left.at(60)).toBeLessThan(b.right.at(60)); });
it('pressed on the way, both ends go on from where they are, at the speed they have', () => {
  const a = beadTo(4, beadAt(0), 0), b = beadTo(1, a, 90);
  for (const e of ['left', 'right'] as const) { expect(b[e].at(0)).toBeCloseTo(a[e].at(90), 6); expect(b[e].speed(0)).toBeCloseTo(a[e].speed(90), 6); }
  expect(beadShape(b, BEAD.ms).x).toBeCloseTo(1, 1);
});
