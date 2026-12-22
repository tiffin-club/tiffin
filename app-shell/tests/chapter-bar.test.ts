import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { barOf } from '../web/src/chaptercount.js';

// Audit 2: in Focus nothing showed where the page stood in its tiffin, or led to another chapter but the sheet.
describe('the chapter bar in Focus', () => {
  it('finds the page on stage among its chapters', () => {
    const cs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(barOf(cs, 'b')).toEqual({ at: 1, n: 3 });
    expect(barOf(cs, 'z')).toEqual({ at: -1, n: 3 });
  });
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  const bar = readFileSync(new URL('../web/src/ChapterBar.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('stands in Focus only where there is another chapter, and opens one along the tiffin', () => {
    expect(app).toMatch(/\{focus && page && !closed && page\.tr && hasChapters\(chapterCount\(page\.tr, covers, lounge\)\) && <ChapterBar tr=\{page\.tr\} on=\{page\.id\} onOpen=\{\(chapters, id\) => setFocused\(\{ line: chapters, id \}\)\} \/>\}/);
    expect(bar).toMatch(/aria-current=\{i === at \? 'page' : undefined\}/);
  });
  it('comes and goes with the rail', () => {
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.chapter-bar \{ opacity: 0; pointer-events: none; \}/);
  });
});
