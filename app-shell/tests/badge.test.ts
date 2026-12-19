import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { badgeOf, badgesOf, inkOn } from '../web/src/badge.js';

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
});
