import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-19: the app's glass over a light page read as grey fog ("너무 어두워서 안이쁜데").
 * The glass takes the light of the page under it: on a light page (data-light-page, from the page's own tone) it is a white
 * frost with graphite marks; on a dark one it stays the dark glass with white marks. Header tabs, the rail, Focus's way back.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => {
  const at = css.indexOf(sel + ' {');
  expect(at, sel).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};
const white = /background: rgba\(255, 255, 255, \.(\d+)\)/;

describe('the glass takes the light of the page under it', () => {
  for (const sel of [':root[data-light-page] .header .tabs', ':root[data-light-page] .rail', ':root[data-light-page] .focus-exit i']) {
    it(`${sel} is a white frost`, () => {
      const r = rule(sel);
      expect(r).toMatch(white);
      expect(Number(white.exec(r)![1])).toBeGreaterThanOrEqual(50);
    });
  }
  it('its marks turn graphite: the tabs, the thumb and Focus’s ✕', () => {
    expect(rule(':root[data-light-page] .header .tabs button')).toMatch(/color: #1c1c1e/);
    expect(rule(':root[data-light-page] .header .tabs .thumb')).toMatch(/background: #1c1c1e/);
    expect(rule(':root[data-light-page] .header .tabs button[aria-selected=\'true\']')).toMatch(/color: #fff/);
    expect(rule(':root[data-light-page] .focus-exit i')).toMatch(/color: #1c1c1e/);
  });
  it('the rail’s frost is inside the wide screens’ rule, where the rail is glass', () => {
    const wide = css.slice(css.indexOf('@media (min-width: 720px) {\n  /* Over a page'));
    expect(wide.slice(0, wide.indexOf('\n}\n'))).toContain(':root[data-light-page] .rail {');
  });
});
