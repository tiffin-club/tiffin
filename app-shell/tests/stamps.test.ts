import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STAMPS } from '../web/src/stampIds.js';

const src = readFileSync(new URL('../web/src/stamps.tsx', import.meta.url), 'utf8');

describe('the stamps are drawn in the app\'s one hand', () => {
  it('has a few, each drawn', () => {
    expect(STAMPS.length).toBeGreaterThanOrEqual(6);
    expect(STAMPS.length).toBeLessThanOrEqual(10);
    for (const id of STAMPS) expect(src).toMatch(new RegExp(`\\b${id}: \\{ fill:`));
  });
  it('shares the icons\' stroke and takes the text colour', () => {
    expect(src).toContain('strokeWidth={1.7}');
    expect(src).toContain('stroke="currentColor"');
  });
  it('none is a phone emoji', () => { expect(src).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u); });
});
