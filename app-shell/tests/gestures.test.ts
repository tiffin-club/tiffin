import { describe, expect, it } from 'vitest';
import { asOne, isTwice, laidEdges, layDepth, laysDown, pinched, seen, sweepOf, turnsTo, type Two } from '../web/src/gestures.js';

const go = (p: Two, a: [number, number], b = a): Two => [[p[0][0] + a[0], p[0][1] + a[1]], [p[1][0] + b[0], p[1][1] + b[1]]], P: Two = [[100, 400], [160, 500]];
describe('two fingers over a work', () => {
  it('are one only where both go the same way, and neither lags', () => {
    expect(asOne(P, go(P, [40, 0]))).toBe(true); expect(asOne(P, go(P, [40, 0], [18, 0]))).toBe(true);
    expect(asOne(P, go(P, [40, 0], [14, 0]))).toBe(false); expect(asOne(P, go(P, [40, 0], [-40, 0]))).toBe(false); expect(asOne(P, go(P, [40, 0], [0, 40]))).toBe(false);
  });
  it('lay it the way they go across; up and down is nothing to an upright one, and stands a lying one', () => {
    expect(sweepOf(P, go(P, [6, 0]), 0).is).toBe('wait'); expect(sweepOf(P, go(P, [20, 0]), 0)).toMatchObject({ is: 'lay', way: 1, axis: 0 }); expect(sweepOf(P, go(P, [-20, 3]), 0)).toMatchObject({ way: -1 });
    expect(sweepOf(P, go(P, [0, 20]), 0).is).toBe('wait'); expect(sweepOf(P, go(P, [0, 40]), 0).is).toBe('no'); expect(sweepOf(P, go(P, [0, 20]), 1)).toMatchObject({ is: 'lay', axis: 1 });
  });
  it('turn it as paper turns under them: its top goes along over the middle, its foot under it', () => {
    expect([turnsTo(1, 200, 422), turnsTo(-1, 200, 422), turnsTo(1, 640, 422), turnsTo(-1, 640, 422)]).toEqual([1, -1, -1, 1]);
  });
  it('that open or close on the way let it go back', () => { expect(pinched(P, go(P, [90, 0]))).toBe(false); expect(pinched(P, go(P, [-20, -40], [60, 60]))).toBe(true); });
  it('carry on when let go far enough, or fast', () => { expect(layDepth(156, 390)).toBe(.5); expect(laysDown(.3, 0)).toBe(true); expect(laysDown(.1, 0)).toBe(false); expect(laysDown(.1, 400)).toBe(true); expect(laysDown(.5, -300)).toBe(false); });
});
it('a work on its side has the screen as it is held', () => {
  expect(seen([0, -50], 0)).toEqual([0, -50]); expect(seen([50, 0], 1).map((n) => n + 0)).toEqual([0, -50]); expect(seen([-50, 0], -1).map((n) => n + 0)).toEqual([0, -50]);
  const e = { top: 59, right: 1, bottom: 34, left: 2 }; expect(laidEdges(e, 1)).toEqual({ top: 1, right: 34, bottom: 2, left: 59 }); expect(laidEdges(e, -1)).toEqual({ top: 2, right: 59, bottom: 1, left: 34 });
});
it('two quick presses in one place, on one work, are a like', () => {
  const a = { id: 'a', at: [100, 100] as const, t: 1000 };
  expect(isTwice(a, { ...a, t: 1300 })).toBe(true); expect(isTwice(a, { ...a, t: 1400 })).toBe(false); expect(isTwice(a, { ...a, id: 'b', t: 1100 })).toBe(false); expect(isTwice(a, { id: 'a', at: [100, 150], t: 1100 })).toBe(false); expect(isTwice(null, a)).toBe(false);
});
