import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* "+ New" brings down the curtain as it was: the line to paste and the dial of the AIs' marks, a small card on a wide screen. */
describe('+ New', () => {
  it('opens the curtain at its home, not a sheet across the whole width', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toContain("onNew={() => { setMenu(false); setOver(false); setCurtain('open'); }}");
    expect(app).not.toContain("begin('new')");
  });
});
