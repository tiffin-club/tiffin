import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Review 12-21 (Kiwon approved): templates stop growing, so Profile no longer leads to them.
describe('Templates entry', () => {
  it('is not a row in Profile', () => {
    const src = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
    expect(src).not.toMatch(/label="Templates"/);
  });
});
