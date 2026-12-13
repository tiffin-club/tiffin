import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner spec 12-13: opening the curtain ran the whole kept talk past the eye, top to bottom (staging, 16 frames of
 * smooth scroll). Opening lands on the talk's place at once; the smooth follow is for a talk already open as it grows.
 */
describe('the talk as the curtain opens', () => {
  const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');

  it('carries the talk at once while the curtain opens, before any follow of it runs', () => {
    const opens = curtain.match(/useLayoutEffect\(\(\) => \{\s*if \(state !== 'open'\) return;[\s\S]*?quick\.current = Math\.max\(quick\.current, performance\.now\(\) \+ SETTLE\);[\s\S]*?\}, \[state\]\);/);
    expect(opens).not.toBeNull();
    // It stands before the follow, so on the frame it opens the window is already set.
    expect(curtain.indexOf(opens![0])).toBeLessThan(curtain.indexOf('const end = (): void =>'));
  });

  it('smooths only outside that window: a reply into a talk already open', () => {
    expect(curtain).toMatch(/behavior: performance\.now\(\) < quick\.current \? 'instant' : 'smooth'/);
  });
});
