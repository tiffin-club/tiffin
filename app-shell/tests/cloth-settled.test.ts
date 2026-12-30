import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const cloth = readFileSync(new URL('../web/src/cloth.ts', import.meta.url), 'utf8');

/* The pixels of a picture are not read in the middle of a turn. */
describe('the light of the work the cloth hangs over', () => {
  it('is read after the turn has settled, and only for the work still there', () => {
    expect(cloth).toMatch(/img\.onload = \(\) => \{ setTimeout\(\(\) => \{ if \(from !== cover\) return; try \{ const c = softOf\(img, 8\)[^\n]*\}, SETTLED_MS\)/);
  });
});
