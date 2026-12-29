import { describe, expect, it } from 'vitest';
import { apart, frame, held, lands, LENS, magnet, rolls, tile, under } from '../web/src/lens.js';

describe('the pictures under the frame', () => {
  it('hold on by the nearest place, and are even with the finger half way', () => { expect(magnet(2)).toBe(2); expect(magnet(.5)).toBeCloseTo(.5, 6); expect(magnet(.2)).toBeCloseTo(.5 * .4 ** 2.2, 6); expect(magnet(-1.3)).toBeCloseTo(-1 - .5 * .6 ** 2.2, 6); });
  it('the one in it is 1.4 times as large, the ones beside it 14 px further out', () => { expect(tile(0, 5)).toMatchObject({ x: 0, scale: LENS.big, near: 1, seen: 1 }); expect(tile(1, 5).x).toBe(86); expect(tile(1, 5).scale).toBeCloseTo(1.03, 2); expect(tile(.457, 5).scale).toBeCloseTo(1.232, 2); });
  it('the frame is pulled along on the way and stands still at a place', () => { expect(Math.abs(frame(3).x)).toBe(0); expect(frame(.457).x).toBeCloseTo(-3.73, 1); expect(frame(2.41).x).toBeCloseTo(-7.52, 0); });
  it('land on a place, three on at most', () => { expect(lands(.4, 0, 5)).toBe(0); expect(lands(1, 5, 5)).toBe(2); expect(lands(1, 90, 9)).toBe(4); expect(lands(2, 90, 3)).toBe(2); });
  it('five go round, four do not and give by 90 px at most', () => { expect(apart(4, 0, 5)).toBe(-1); expect(under(-1, 5)).toBe(4); expect(apart(3, 0, 4)).toBe(3); expect(held(-40, 4) * LENS.pitch).toBeGreaterThan(-90); expect(held(-.5, 4)).toBeGreaterThan(-.5); });
  it('settle within the time they are given, on the speed of the finger', () => { const w = rolls(0, 3, 13); expect(w.speed(0)).toBeCloseTo(13, 6); expect(w.at(LENS.ms)).toBeCloseTo(3, 2); });
});
