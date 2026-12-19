import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-19: the app's glass over a light page read as grey fog, and then the white frost read as ceramic ("세라믹같냐");
 * the aim is glass as iOS draws it. One material, kept in three variables, worn by the header's tabs and Focus's ✕ and ⋯:
 * a thin fill the page shows through, a blur that keeps its colour, a bright rim. The light page swaps the variables, not the controls.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const block = (sel: string): string => {
  const at = css.indexOf(sel + ' {');
  expect(at, sel).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};
const alphas = (fill: string): number[] => [...fill.matchAll(/rgba\(255, 255, 255, (\.\d+)\)/g)].map((m) => Number(m[1]));
const dark = block(':root'), light = block(':root[data-light-page]');

describe('the app’s glass is one material that takes the page’s light', () => {
  for (const sel of ['.header .tabs', ':is(.focus-exit, .focus-more) i']) {
    it(`${sel.trim()} wears it, with the -webkit- blur iOS needs`, () => {
      const r = block(sel);
      expect(r).toMatch(/background: var\(--glass-fill\); box-shadow: var\(--glass-edge\); -webkit-backdrop-filter: var\(--glass-filter\); backdrop-filter: var\(--glass-filter\)/);
    });
  }
  it('no control paints a glass of its own over it on a light page', () => {
    // Where a browser cannot blur (@supports not), the pill is solid on purpose.
    expect(css.replace(/^@supports not .*$/m, '')).not.toMatch(/:root\[data-light-page\] (\.header \.tabs|:is\(\.focus-exit, \.focus-more\) i) \{[^}]*background/);
  });
  it('the fill is thin enough for the page to show through: at most a fifth on a light page, less on a dark one', () => {
    for (const [v, most] of [[light, 0.2], [dark, 0.15]] as const) {
      const a = alphas(/--glass-fill: ([^;]*);/.exec(v)![1]!);
      expect(a.length).toBe(2);
      expect(Math.max(...a)).toBeLessThanOrEqual(most);
    }
  });
  it('a bright rim along its top, and the blur keeps the colour under it', () => {
    for (const v of [light, dark]) {
      expect(/--glass-edge: inset 0 1px 0 rgba\(255, 255, 255, \.\d+\)/.test(v)).toBe(true);
      expect(/--glass-filter: blur\(\d+px\) saturate\(1\.\d+\)/.test(v)).toBe(true);
    }
  });
  it('its marks turn graphite on a light page: the tabs, the thumb and Focus’s ✕', () => {
    expect(block(':root[data-light-page] .header .tabs button')).toMatch(/color: #1c1c1e/);
    expect(block(':root[data-light-page] .header .tabs .thumb')).toMatch(/background: #1c1c1e/);
    expect(block(':root[data-light-page] :is(.focus-exit, .focus-more) i')).toMatch(/color: #1c1c1e/);
  });
});
