import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { heightOf, outgrown } from '../web/src/reach.js';

describe('a talk is Full by its length, not by a button', () => {
  it('a line or two stays at the top', () => {
    expect(outgrown(['Hermes is here.'], 393, 852)).toBe(false);
    expect(outgrown(['Three pages came in.', 'Weather moved.'], 393, 852)).toBe(false);
  });
  it('a long reply passes half the screen', () => {
    const long = Array.from({ length: 5 }, () => 'x'.repeat(160));
    expect(outgrown(long, 393, 852)).toBe(true);
  });
  it('grows with the lines and with a narrower screen', () => {
    expect(heightOf(['a'.repeat(120)], 320)).toBeGreaterThan(heightOf(['a'.repeat(120)], 520));
    expect(heightOf(['a', 'b'], 393)).toBeGreaterThan(heightOf(['a'], 393));
  });
  it('the curtain leans into Full when the talk outgrows the peek', () => {
    const c = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
    expect(c).toMatch(/state === 'peek' && last && outgrown\(.*\)\) onState\('open'\)/);
  });
});
