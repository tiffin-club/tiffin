import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { badgeOf, badgesOf, inkOn } from '../web/src/badge.js';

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
  // Owner 12-13 (desktop): five disks all read "Ti"; on staging 성수동 and 성수동 겨울 아침 were both 성수, QA espresso and QA cafés both QA.
  it('is never the same as another tiffin\'s', () => {
    expect(badgesOf(['Tiffin 1', 'Tiffin 2', 'Tiffin 3'])).toEqual(['T1', 'T2', 'T3']);
    expect(badgesOf(['성수동', '성수동 겨울 아침'])).toEqual(['성수', '성겨']);
    expect(badgesOf(['QA espresso', 'QA cafés', 'F1 2026'])).toEqual(['QE', 'QC', 'F1']);
    expect(badgesOf(['Fashion', 'Fall'])).toEqual(['F1', 'F2']);
    for (const names of [['a', 'a b', 'a c', 'ab'], ['x y', 'x y', 'xy']]) expect(new Set(badgesOf(names)).size).toBe(new Set(names).size);
    expect(rail).toMatch(/badgesOf\(tiffins\.map\(\(p\) => p\.tiffin\)\)/);
  });
  it('wears its newest page’s colour, with the ink that reads on it', () => {
    expect(inkOn('#121110')).toBe('#fff');
    expect(inkOn('#b71c1c')).toBe('#fff');
    expect(inkOn('#f5e6c8')).toBe('#1c1c1e');
    expect(inkOn('red')).toBe('#fff');
    expect(rail).toMatch(/'--tint': p\.color, '--ink-on': inkOn\(p\.color\)/);
    expect(css).toMatch(/\.tiffins \.disk:not\(\[aria-pressed='true'\]\) \{ background: var\(--tint\); color: var\(--ink-on\); box-shadow: inset 0 0 0 1px var\(--line\); \}/);
  });
  it('cuts no bar from the page for the upright rail: the stage keeps the window’s whole width', () => {
    expect(css).not.toMatch(/html\[data-posture='[a-z]+'\] \.stage/);
  });
});
