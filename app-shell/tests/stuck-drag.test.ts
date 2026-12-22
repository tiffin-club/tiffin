import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P0-4 (usability audit 12-21): after Like, Unlike, Share's system sheet and More, the stage stayed a page's width aside with
// both frames hidden for over a minute: 'holding' came every 100 ms and kept re-arming the lost-drag watch, so no release came.
const src = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const STILL_MAX = Number(src.match(/export const STILL_MAX = (\d+);/)?.[1]);
const keepsHolding = (now: number, moved: number): boolean => now - moved < STILL_MAX;

describe('a drag the page keeps saying it holds', () => {
  it('is kept while it moved lately, and put back once it has been still past STILL_MAX', () => {
    expect(STILL_MAX).toBeGreaterThanOrEqual(1500);
    expect(STILL_MAX).toBeLessThanOrEqual(3000);
    expect(keepsHolding(1000, 0)).toBe(true);
    expect(keepsHolding(STILL_MAX + 1, 0)).toBe(false);
    expect(src).toMatch(/export const keepsHolding = \(now: number, moved: number\): boolean => now - moved < STILL_MAX;/);
    expect(src).toMatch(/if \(m\.tiffin === 'holding'\) \{ if \(lost\.current && keepsHolding\(performance\.now\(\), movedAt\.current\)\) watch\(\); return; \}/);
  });
  it('is put back at once when a sheet covers the stage or the page is hidden, not when the page\'s frame takes focus', () => {
    expect(src).toMatch(/useEffect\(\(\) => \{ if \(covered\) putBack\(\); \}, \[covered\]\);/);
    expect(src).toMatch(/document\.addEventListener\('visibilitychange', away\)/);
    expect(src).not.toMatch(/addEventListener\('blur', putBack\)/);
  });
});
