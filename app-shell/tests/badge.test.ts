import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { badgeOf, inkOn } from '../web/src/badge.js';

const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

/*
 * Owner 12-10 (real phone and desktop): tiffins were told apart by one initial, and the desktop's upright rail sat over the
 * page's own text at the left edge.
 */
describe('a tiffin’s disk', () => {
  it('shows two characters, so F1 2026 and Fashion are not both an F', () => {
    expect(badgeOf('F1 2026')).toBe('F1');
    expect(badgeOf('  fashion week')).toBe('Fa');
    expect(badgeOf('H')).toBe('H');
    expect(badgeOf('성수 핫플')).toBe('성수');
    expect(badgeOf('')).toBe('');
  });
  it('wears its newest page’s colour, with the ink that reads on it', () => {
    expect(inkOn('#121110')).toBe('#fff');
    expect(inkOn('#b71c1c')).toBe('#fff');
    expect(inkOn('#f5e6c8')).toBe('#1c1c1e');
    expect(inkOn('red')).toBe('#fff');
    expect(rail).toMatch(/badgeOf\(p\.tiffin\)/);
    expect(rail).toMatch(/'--tint': p\.color, '--ink-on': inkOn\(p\.color\)/);
    expect(css).toMatch(/\.tiffins \.disk:not\(\[aria-pressed='true'\]\) \{ background: var\(--tint\); color: var\(--ink-on\); box-shadow: inset 0 0 0 1px var\(--line\); \}/);
  });
  it('keeps the upright rail out of the page: beside the stage, the stage starts to its right', () => {
    expect(css).toMatch(/html\[data-posture='medium'\] \.stage, html\[data-posture='expanded'\] \.stage \{ left: 92px; \}/);
  });
});
