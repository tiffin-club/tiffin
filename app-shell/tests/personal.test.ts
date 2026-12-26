import { describe, expect, it } from 'vitest';
import { KINDS, personalIn, type Work } from '../src/make/personal.js';
import { WORKS } from './personal-works.js';

/* Owner 2026-12-26: what may be somebody's own stays in their Mine until they say so (src/make/personal.ts). Made-up works only. */
describe('what in a work may be somebody\'s own', () => {
  for (const [name, kind, w] of WORKS) it(`${kind ? `is held back: ${name}` : `goes by itself: ${name}`}`, () => {
    const seen = personalIn({ files: [], ...w } as Work);
    if (kind) expect(seen).toContain(kind); else expect(seen).toEqual([]);
  });
  it('is said by its kind, in words that repeat nothing of it', () => {
    for (const said of Object.values(KINDS)) expect(said).not.toMatch(/[0-9@]/);
  });
  it('reads a large script in no time worth telling', () => {
    const js = 'var a="x y";'.repeat(200_000), t = performance.now();
    personalIn({ html: `<script>${js}</script>`, files: [] });
    expect(performance.now() - t).toBeLessThan(3000);
  });
});
