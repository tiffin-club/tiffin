import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-6 (usability audit 12-21): a 12-chapter sheet was a 3,800 px strip with no way to jump. Its numbers, added then, covered
// the cards at 40 chapters (owner 12-22). It is Mine's grid now: every chapter by its picture and name, a page at a time.
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const sheet = read('ChapterSheet.tsx'), grid = read('CoverGrid.tsx');

describe('a tiffin\'s chapters over the page playing', () => {
  it('are laid out as Mine lays them, the one on stage ringed and in view', () => {
    expect(sheet).toMatch(/<Laid tr=\{page\.tr\}[^\n]*page=\{page\} marked /);
    expect(grid).toMatch(/on: \(marked \|\| begun\) && p\.id === page\.id/);
    expect(grid).toMatch(/start=\{line \? Math\.max\(0, line\.findIndex\(\(p\) => p\.id === page\.id\)\) : undefined\}/);
    expect(sheet).not.toMatch(/chapters-index|chapters-strip/);
  });
  it('have the tiffins beside this one along the foot, where they played from Mine', () => {
    expect(sheet).toMatch(/beside\.length > 1 && <nav className="chapters-beside"/);
    expect(read('App.tsx')).toMatch(/const along = focused\?\.mine \?/);
  });
});
