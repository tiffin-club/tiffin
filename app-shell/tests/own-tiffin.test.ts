import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownsTiffin } from '../web/src/chaptercount.js';

// P1-2 (usability audit 12-21): chapter 12 of the person's own tiffin offered Send to the Lounge, chapter 1 offered Save.
describe('a chapter of the person\'s own tiffin', () => {
  it('is theirs whichever chapter it is', () => {
    const covers = [{ tr: 'tr_own', own: true }, { tr: 'tr_saved', own: false }];
    expect(ownsTiffin('tr_own', covers)).toBe(true);
    expect(ownsTiffin('tr_saved', covers)).toBe(false);
    expect(ownsTiffin(undefined, covers)).toBe(false);
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/const on: Shelf \| null = page \? \(page\.id\.startsWith\('pg_'\) && ownsTiffin\(page\.tr, covers\) \? 'mine' : shelfOf\(mine, page\.id\)\) : null;/);
  });
});
