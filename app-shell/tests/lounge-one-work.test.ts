import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { endless, magazinesOf } from '../web/src/magazine.js';

/*
 * Owner 12-23: "뭔가 이상하게 묶여가지고 라운지에서 옆으로 넘겨야하는데". The Lounge turns one work at a time, up and down; a
 * tiffin's chapters are turned inside it.
 */
const read = (p: string): string => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');
const pg = (id: string, tr: string, made: number) => ({ id, tiffin: tr, tr, made });

describe('one work a turn in the Lounge', () => {
  it('stands as one card among the others in the grid, and has the whole screen in the reel, a turn up and down', () => {
    const strip = read('Strip.tsx');
    expect(strip).not.toMatch(/<Leaves /);
    expect(read('Reel.tsx')).toMatch(/<Leaves turn=\{turn\} way="down" axisOnly /);
    expect(strip).toMatch(/shown\.map\(work\)/);
    expect(strip + read('styles.css')).not.toMatch(/chapter-dots/);
  });
  it('opens each tiffin one chapter further on every round, so every chapter comes to stand there', () => {
    const mags = magazinesOf([pg('a1', 'a', 1), pg('a2', 'a', 2), pg('a3', 'a', 3), pg('b1', 'b', 1)], { a1: 1 });
    const shown = endless(mags, 3).filter((m) => m.tr === 'a').map((m) => m.chapters[m.at]!.id);
    expect(shown).toEqual(['a2', 'a3', 'a1', 'a2']);
  });
});
