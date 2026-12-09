import { describe, expect, it } from 'vitest';
import { RING_MIN, ringOf } from '../web/src/kept.js';

describe('what the agent keeps, as a dial the person turns', () => {
  it('nothing kept, no dial', () => {
    expect(ringOf(0)).toBe(0);
  });
  it('a few kept tiffins are laid round again until the ring is wider than a phone, so it never shows a gap', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const ring = ringOf(n);
      expect(ring).toBeGreaterThanOrEqual(RING_MIN);
      expect(ring % n).toBe(0); // each one comes round the same number of times
    }
  });
  it('enough kept tiffins stand once each', () => {
    expect(ringOf(RING_MIN)).toBe(RING_MIN);
    expect(ringOf(9)).toBe(9);
  });
});
