import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isLight } from '../web/src/top.js';

/*
 * No haze at the foot (owner 12-09, IMG_2273: "still blur" along the bottom of a light page). A dark gradient over the
 * page's foot read as grey fog (as at the top, Campsite #126). What is written there takes the tone of the page instead:
 * white on a dark page, graphite on a light one, told by the colour the page reports.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the foot of a page', () => {
  it('has no gradient laid over it', () => {
    expect(rail).not.toMatch(/className="foot"/);
    expect(css).not.toMatch(/^\.foot \{/m);
  });
  it('writes in graphite on a light page', () => {
    expect(css).toMatch(/\[data-light-page\] \.info \{[^}]*color: #1c1c1e/);
    expect(app).toMatch(/data-light-page/);
  });
  it('tells a light page from a dark one', () => {
    expect(isLight('rgb(243, 238, 230)')).toBe(true);
    expect(isLight('#f2f2f7')).toBe(true);
    expect(isLight('#121110')).toBe(false);
    expect(isLight('rgb(20, 30, 60)')).toBe(false);
    expect(isLight('nonsense')).toBe(false);
  });
});
