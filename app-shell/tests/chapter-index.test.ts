import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-6 (usability audit 12-21): a 12-chapter sheet was a 3,800 px strip with no way to jump. Its numbers, added then, covered
// the cards at 40 chapters (owner 12-22). It is laid out as Mine lays it: every chapter by its picture and its own name.
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const sheet = read('ChapterSheet.tsx'), grid = read('Bundle.tsx');

describe('a tiffin\'s chapters over the page playing', () => {
  it('are laid out as Mine lays them, the one on stage ringed and in view', () => {
    expect(sheet).toMatch(/<Bundle tr=\{page\.tr\}[^\n]*page=\{page\} marked /);
    expect(grid).toMatch(/\(marked \|\| begun\) && w\.id === page\.id \? 'true'/);
    expect(grid).toMatch(/querySelector\('\[aria-current\]'\)\?\.scrollIntoView/);
    expect(sheet).not.toMatch(/chapters-index|chapters-strip/);
  });
  it('and nothing else: no tiffin beside it', () => { expect(sheet).not.toMatch(/beside/); });
});
