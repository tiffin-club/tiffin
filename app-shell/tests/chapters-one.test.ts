import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chapterCount, hasChapters } from '../web/src/chaptercount.js';

// P1-5 (usability audit 12-21): on the Lounge's 8 one-chapter tiffins, Chapters opened a sheet with the one page already on stage.
describe('the Chapters button', () => {
  const lounge = [{ tr: 'tr_a' }, { tr: 'tr_b' }, { tr: 'tr_b' }];
  it('counts the maker\'s own chapters from Mine, else the tiffin\'s chapters in the Lounge', () => {
    expect(chapterCount('tr_a', [{ tr: 'tr_a', count: 12 }], lounge)).toBe(12);
    expect(chapterCount('tr_a', [], lounge)).toBe(1);
    expect(chapterCount('tr_b', [], lounge)).toBe(2);
  });
  it('stands only where there is another chapter to go to', () => {
    expect(hasChapters(1)).toBe(false);
    expect(hasChapters(2)).toBe(true);
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/const many = page\?\.tr \? chapterCount\(page\.tr, covers, lounge\) : 1;/);
    expect(app).toMatch(/onChapters=\{hasChapters\(many\) \?/);
  });
});
