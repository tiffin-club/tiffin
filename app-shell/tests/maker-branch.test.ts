import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const maker = readFileSync(new URL('../web/src/Maker.tsx', import.meta.url), 'utf8');

/** A maker's page tells a family as the Lounge does: what a work came of over it, what grew of it under it. */
describe('a maker page stem', () => {
  it('draws the branch under each work and under the lead, and what it came of over it', () => {
    expect(maker).toContain('{came(p)}{card(p)}{words(p)}{grew(p)}');
    expect(maker).toContain('{grew(lead)}');
    expect(maker).toContain('<Grown of={p.title} branch={b}');
  });
});

const library = readFileSync(new URL('../web/src/Library.tsx', import.meta.url), 'utf8');
describe('an open source page stem', () => {
  it('draws the same branch under each work and the lead', () => {
    expect(library).toContain('{came(p)}{pic(p)}{words(p)}{grew(p)}');
    expect(library).toContain('{grew(lead)}');
  });
});
