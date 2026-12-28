import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * One Escape, or one system back, closes one thing: the topmost (docs/INTERACTION_SPEC.md §1.1). Owner 12-23 ("esc누르면 뭐가
 * 된다 이런 좀 규정"): over a page in Focus, a maker's page, Like's sign-in and the player stayed up while Focus closed under them.
 * In a browser: tests/escape.e2e.mjs.
 */
const dir = new URL('../web/src/', import.meta.url);
const read = (f: string): string => readFileSync(new URL(f, dir), 'utf8');
const app = read('App.tsx');

describe('what lies over something closes by Escape and by back', () => {
  it('Focus leaves an Escape to whatever lies over it', () => {
    const over = /sheet\.current = ([^;]*);/.exec(app)![1]!;
    for (const s of ['more', 'said', 'maker', 'signing', 'saying', 'sheetOf']) expect(over).toContain(s);
    expect(app).toMatch(/e\.key === 'Escape' && !sheet\.current && !playerUp\(\)/);
  });
});
