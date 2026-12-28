import { describe, expect, it } from 'vitest';
import { TINTS, tintOf } from '../web/src/initial.js';

describe('the circle that stands in for a face', () => {
  it('wears one of ten colours, the same one each time for the same name', () => {
    expect(TINTS).toEqual(['#5b5b62', '#8d5a3b', '#3d6a5a', '#3c5f86', '#6d4a78', '#7a4650', '#4d6b3c', '#3f5a66', '#86612c', '#54508a']);
    for (const n of ['Kai', 'Mina', '소라', '']) { expect(TINTS).toContain(tintOf(n)); expect(tintOf(n)).toBe(tintOf(n)); }
  });
  it('differs between people', () => { expect(new Set(['Kai', 'Mina', 'Jonas', '소라', 'Theo', 'Ada'].map(tintOf)).size).toBeGreaterThan(2); });
});
