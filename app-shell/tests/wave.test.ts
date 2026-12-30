import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RAIL_SPREAD, risesOf } from '../web/src/wave.js';

/* A work's rail comes up in the order of its icons' distance from the tap that called it, and at one pace wherever the tap was. */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('how the rail rises', () => {
  it('first icon to last in 100 ms, wherever the tap was (owner 12-23: "느리게 로딩됐다가")', () => {
    const rail = [300, 360, 420, 480].map((y) => ({ x: 1340, y }));
    expect(RAIL_SPREAD).toBe(100);
    for (const tap of [{ x: 1200, y: 100 }, { x: 40, y: 20 }]) {
      const at = risesOf(tap, rail);
      expect(at[0]).toBe(0); expect(at.at(-1)).toBe(RAIL_SPREAD); expect(at).toEqual([...at].sort((p, q) => p - q));
    }
    expect(risesOf({ x: 1200, y: 900 }, rail).at(-1)).toBe(0);
    expect(risesOf({ x: 0, y: 0 }, [{ x: 5, y: 5 }])).toEqual([0]);
  });
  it('in that order, set before the first paint', () => {
    expect(read('Rail.tsx')).toMatch(/useLayoutEffect\([\s\S]*?risesOf\(arrive, [\s\S]*?c\.style\.animationDelay = `\$\{rises\[i\]\}ms`/);
    expect(read('styles.css')).toMatch(/\.rail\[data-arrive\] > \* \{ animation: rail-rise 220ms /);
  });
});
