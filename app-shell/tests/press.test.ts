import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { givesAt, goesIn, PLAYED, PRESS, pressEase, springEase, springsBack } from '../web/src/press.js';

describe('the press of every button', () => {
  it('takes four pixels off each way, whatever the size, and no more than that off a small one', () => {
    for (const [w, h] of [[132, 64], [342, 56], [56, 56]] as const) { const [x, y] = givesAt(w, h); expect(w - w * x).toBeCloseTo(4); expect(h - h * y).toBeCloseTo(4); }
    expect(givesAt(24, 24)).toEqual([1 - 4 / 48, 1 - 4 / 48]);
  });
  it('is in within 190 ms and never goes past', () => {
    const at = Array.from({ length: 60 }, (_, i) => goesIn(i * 10));
    expect(goesIn(0)).toBe(0); expect(goesIn(PRESS.ms)).toBeGreaterThan(.99); expect(Math.max(...at)).toBeLessThanOrEqual(1);
    expect(at.every((v, i) => !i || v >= at[i - 1]!)).toBe(true);
  });
  it('is told to the style as one curve from 0 to 1', () => { expect(pressEase()).toMatch(/^linear\(0, .*, 1\)$/); });
});

/* Owner 2027-01-02: over a work that is played, the glass is springy under the finger. */
describe('the press over a work that is played', () => {
  const at = Array.from({ length: PLAYED.ms / 10 + 1 }, (_, i) => springsBack(i * 10));
  it('comes back past its size once, by no more than three hundredths of it, and rests', () => {
    const over = (Math.max(...at) - 1) * (1 - PLAYED.in); expect(over).toBeGreaterThan(.02); expect(over).toBeLessThan(.03);
    const top = at.indexOf(Math.max(...at)), low = Math.min(...at.slice(top)); expect((1 - low) * (1 - PLAYED.in)).toBeLessThan(.01); expect(Math.abs(at.at(-1)! - 1)).toBeLessThan(.02);
    expect(springEase()).toMatch(/^linear\(0, .*, 1\)$/);
  });
  it('is the same on every one of them, in the style, and none of it with reduced motion', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.pause button:active > i, \.whole-strip > button:active i \{ transform: scale\(\.88\); transition-duration: 90ms/);
    for (const k of ['exit', 'full', 'pause', 'sound', 'hand', 'say', 'more', 'turn']) expect(css, k).toMatch(new RegExp(`:is\\([^)]*\\.focus-${k}[^)]*\\)\\.tap:active > i`));
    expect(css).toMatch(/\.focus-dock, \.app\[data-row\] \.focus-level:not\(\[data-held\]\) \{ transition: none !important; transform: none !important; \}/);
  });
  it('the row answers again a moment after a finger has left the game, not two seconds', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8'), app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/export const ROW_OFF = 280;/); expect(css).toMatch(/\.app\[data-row\]\[data-game\]\[data-down\]:not\(\[data-back\]\) :is\(\.held, \.focus-say\):not\(:focus-visible\) \{ pointer-events: none; \}/);
  });
});
