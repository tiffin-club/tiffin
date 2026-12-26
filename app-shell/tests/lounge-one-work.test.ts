import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { endless, magazinesOf, oneEach } from '../web/src/magazine.js';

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

/* A line has one place in the first round, and the work the others were made from stands there on them (docs/SPIN-OFF-LINE.md). */
describe('a line in the Lounge', () => {
  const on = (id: string, tr: string, root?: string) => ({ ...pg(id, tr, 1), pile: root ? { root } : {} }), shown = (ms: { chapters: { id: string }[]; at: number }[]) => ms.map((m) => m.chapters[m.at]!.id);
  it('takes one place in the first round, where the first of it came, and is the original there', () => {
    const mags = magazinesOf([pg('x', 'x', 1), on('b', 'b', 'a'), pg('y', 'y', 1), on('a', 'a'), on('c', 'c', 'a')]);
    expect(shown(oneEach(mags))).toEqual(['x', 'a', 'y']);
    // The rounds after bring each of them with a place of its own.
    expect(shown(endless(mags, 1, oneEach(mags))).slice(3).sort()).toEqual(['a', 'b', 'c', 'x', 'y']);
  });
  it('leaves what was prepared for the person as it is, and never the line twice', () => {
    const mags = magazinesOf([on('b', 'b', 'a'), on('a', 'a'), pg('x', 'x', 1)]);
    expect(shown(oneEach(mags, 'b'))).toEqual(['b', 'x']);
  });
  it('opens the original\'s tiffin on it, and shows a spin-off itself where its original is not listed', () => {
    const mags = magazinesOf([on('b', 'b', 'a2'), pg('a1', 'a', 1), { ...on('a2', 'a'), made: 2 }, on('z', 'z', 'gone')]);
    expect(shown(oneEach(mags))).toEqual(['a2', 'z']);
  });
});
