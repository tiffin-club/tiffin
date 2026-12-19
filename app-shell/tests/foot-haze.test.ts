import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isLight } from '../web/src/top.js';

/*
 * No haze at the foot (IMG_2273: "still blur" along the bottom of a light page). A dark gradient over the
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
  it('shows its page dots at 3:1 or more against the page, light or dark (WCAG 1.4.11)', () => {
    const lum = (c: number[]): number => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const over = (fg: number[], a: number, bg: number[]): number[] => fg.map((v, i) => v * a + bg[i]! * (1 - a));
    const ratio = (a: number[], b: number[]): number => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };
    const light = /\[data-light-page\] \.info \.dots i \{ background: rgba\(28, 28, 30, ([\d.]+)\)/.exec(css), dark = /^\.info \.dots i \{[^}]*background: rgba\(255, 255, 255, ([\d.]+)\)/m.exec(css);
    const cream = [243, 240, 235], white = [255, 255, 255], night = [20, 20, 21];
    for (const bg of [cream, white]) expect(ratio(over([28, 28, 30], Number(light![1]), bg), bg)).toBeGreaterThanOrEqual(3);
    expect(ratio(over([255, 255, 255], Number(dark![1]), night), night)).toBeGreaterThanOrEqual(3);
  });
});
