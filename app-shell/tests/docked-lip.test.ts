import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Docked (desktop), the folded panel shows only a pill in the header row, clipped 180px to 60px from the right edge, and
 * the lip's words are laid in it. The pill is drawn for every state but open (closed and leaning in), so the words must be
 * placed for every state but open: placed only for closed, a lean-in centred them in the 400px panel and the pill showed
 * "ne" of "Ask me" (staging, 1440 wide, 12-11).
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the docked lip keeps its words inside the pill', () => {
  it('lays the words in the pill whenever the pill is what shows', () => {
    expect(css).toMatch(/html\[data-posture='expanded'\] \.curtain:not\(\[data-state='open'\]\) \.grip \{ align-self: flex-end; width: 120px; margin: 0 60px 6px 0; \}/);
    expect(css).toMatch(/html\[data-posture='medium'\] \.curtain:not\(\[data-state='open'\]\) \.grip,/);
  });

  it('the pill and the words agree on where the pill is', () => {
    expect(css).toMatch(/\.curtain:not\(\[data-state='open'\]\) \{ clip-path: inset\(calc\(100% - 44px\) 60px 0 calc\(100% - 180px\) round 22px\); \}/);
  });
});
