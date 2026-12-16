import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * The minified bridge can hold `$&` or `$'` (esbuild named a variable `$`, #629). Handed to String.replace as the replacement
 * string, those are read as patterns and the bridge comes out broken, so a release's e2e failed on a page that never ran.
 * The worker splices it in (src/play/bridge.ts); the e2e harnesses hand it through a function, which is taken as it is.
 */
const HARNESSES = ['play', 'focus', 'moments'].map((n) => `tests/${n}.e2e.mjs`);

describe('the e2e harnesses', () => {
  it('put the bridge into a page whole, never as a replacement string', () => {
    for (const f of HARNESSES) expect(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), f).not.toMatch(/\.replace\('<head>', `<head><script>\$\{BRIDGE\}/);
  });
  it('the worker splices the bridge in rather than replacing', () => {
    expect(readFileSync(new URL('../src/play/bridge.ts', import.meta.url), 'utf8')).not.toMatch(/\.replace\([^)]*BRIDGE\b/);
  });
});
