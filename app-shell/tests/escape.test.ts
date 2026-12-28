import { readdirSync, readFileSync } from 'node:fs';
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
  // Those the app itself closes: their state is App's, or another file's grid (CoverGrid) hears for them.
  const APPS: Record<string, RegExp> = { 'Curtain.tsx': /open && !over\) return backCloses/, 'More.tsx': /more \|\| said \|\| sheetOf \? backCloses/, 'About.tsx': /more \|\| said \|\| sheetOf \? backCloses/, 'ChapterSheet.tsx': /more \|\| said \|\| sheetOf \? backCloses/ };
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.tsx') && /role="dialog"/.test(read(f)))) it(f, () => {
    const by = f === 'Curtain.tsx' ? read('posture.ts') : f === 'ChapterSheet.tsx' ? read('CoverGrid.tsx') : read(f);
    expect(by).toMatch(/key === 'Escape'/);
    if (APPS[f]) expect(app).toMatch(APPS[f]); else expect(read(f)).toMatch(/backCloses\(/);
  });
  it('Focus leaves an Escape to whatever lies over it', () => {
    const over = /sheet\.current = ([^;]*);/.exec(app)![1]!;
    for (const s of ['more', 'said', 'maker', 'signing', 'saying', 'sheetOf']) expect(over).toContain(s);
    expect(app).toMatch(/e\.key === 'Escape' && !sheet\.current && !playerUp\(\)/);
  });
});
