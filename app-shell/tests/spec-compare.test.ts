import { describe, expect, it } from 'vitest';
import { judge, pixels, rgba, sameColor, TOL } from './spec/compare.mjs';

const part = { x: 10, y: 20, w: 216, h: 56, family: 'Pretendard', size: '15px', weight: '500', line: '22px', spacing: 'normal', color: 'rgb(22, 22, 20)', ground: 'rgba(255, 255, 255, 0.62)', radius: 999 };

describe('the side-by-side check of the screens tells a planted error', () => {
  it('says nothing of a part against itself', () => expect(judge(part, { ...part })).toEqual([]));
  it('allows 1 px and no more', () => {
    expect(judge(part, { ...part, x: 11, h: 55 })).toEqual([]);
    expect(judge(part, { ...part, x: 12 })).toHaveLength(1);
    expect(judge(part, { ...part, h: 44 })[0]).toContain('h:');
  });
  it('holds type exactly', () => {
    for (const k of ['family', 'size', 'weight', 'line', 'spacing'] as const) expect(judge(part, { ...part, [k]: 'x' }), k).toHaveLength(1);
  });
  it('allows a colour within 6 of 255 a channel', () => {
    expect(sameColor('rgb(22, 22, 20)', 'rgb(28, 22, 20)')).toBe(true);
    expect(sameColor('rgb(22, 22, 20)', 'rgb(29, 22, 20)')).toBe(false);
    expect(sameColor('rgba(0, 0, 0, 0)', 'rgba(9, 9, 9, 0)')).toBe(true);
    expect(rgba('color(srgb 1 0 0 / 0.5)')).toEqual([255, 0, 0, 0.5]);
    expect(judge(part, { ...part, ground: 'rgba(255, 255, 255, 0.15)' })).toHaveLength(1);
  });
  it('takes a corner rounder than the part for the part\'s own half height', () => {
    expect(judge(part, { ...part, radius: 28 })).toEqual([]);
    expect(judge(part, { ...part, h: 36, radius: 999 }, ['radius'])).toEqual([]);
    expect(judge(part, { ...part, radius: 16 })).toHaveLength(1);
  });
  it('counts a missing part and an extra one', () => {
    expect(judge(part, null)[0]).toContain('missing');
    expect(judge(null, part)[0]).toContain('extra');
  });
  it('measures a screen: the mean difference and the share far off', () => {
    const a = new Uint8Array(400), b = new Uint8Array(400);
    expect(pixels(a, b)).toEqual({ mean: 0, big: 0 });
    b[0] = 255;
    expect(pixels(a, b)!.big).toBe(0.01);
    expect(pixels(a, b)!.mean).toBeCloseTo(0.85);
    expect(TOL.mean).toBe(2.6);
    expect(TOL.big).toBe(0.025);
  });
});
