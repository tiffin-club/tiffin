import { describe, expect, it } from 'vitest';
import { cubeTransform, lightOf, turnTo } from '../web/src/cube.js';
import { SPRINGS, stepsOf, way } from '../web/src/motion.js';

describe('the cube goes as a spring', () => {
  it('is where it is to be at each moment, and never past it', () => {
    const w = way(0, 1, SPRINGS.cube);
    for (const [ms, at] of [[0, 0], [60, .184], [120, .462], [180, .678], [240, .818], [300, .901], [400, .966], [520, .991]] as const) expect(w.at(ms)).toBeCloseTo(at, 2);
    expect(Math.max(...stepsOf(w, 1, SPRINGS.cube.ms))).toBe(1);
  });
  it('turned back on the way goes on from the angle and the speed it has', () => {
    const out = turnTo(-90, null, 0, 1000), back = turnTo(0, out, 0, 1130);
    expect(back.way.at(0)).toBeCloseTo(out.way.at(130), 6);
    expect(back.way.speed(0)).toBeCloseTo(out.way.speed(130), 6);
    expect(back.way.at(16)).toBeLessThan(back.way.at(0));
    expect(Math.abs(back.way.at(560))).toBeLessThan(2);
  });
  it('darkens the face that goes aside to .6 and lights the one that comes', () => {
    expect([lightOf('lounge', 0), lightOf('mine', 0), lightOf('lounge', -90), lightOf('mine', -90)]).toEqual([1, .6, .6, 1]);
    expect(lightOf('lounge', -40.4)).toBeCloseTo(.82, 2); expect(lightOf('mine', -40.4)).toBeCloseTo(.78, 2);
    expect(cubeTransform(false, -90)).toContain('rotateY(-90deg)');
  });
});
