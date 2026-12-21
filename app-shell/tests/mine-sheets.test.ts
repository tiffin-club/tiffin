import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PER_SHEET, sheetsOf } from '../web/src/sheets.js';

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Mine on one screen (plan item 5)', () => {
  it('cuts the covers into sheets of six, the last one short', () => {
    const s = sheetsOf(Array.from({ length: 14 }, (_, i) => i));
    expect(PER_SHEET).toBe(6);
    expect(s.map((x) => x.length)).toEqual([6, 6, 2]);
    expect(s.flat()).toEqual(Array.from({ length: 14 }, (_, i) => i));
    expect(sheetsOf([])).toEqual([]);
  });
  it('lays the sheets side by side, each exactly the screen, with no scroll down', () => {
    const css = read('styles.css');
    expect(css).toMatch(/\.covers \{ position: absolute; inset: 0; overflow: hidden; \}/);
    expect(css).toMatch(/\.covers-sheets \{[^}]*overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory/);
    expect(css).toMatch(/\.covers-grid \{[^}]*height: 100%;[^}]*grid-template-rows: repeat\(3, minmax\(0, 1fr\)\)/);
    expect(css).not.toMatch(/\.cover \{[^}]*aspect-ratio/);
    expect(read('MineCovers.tsx')).toMatch(/sheetsOf\(all\)\.map/);
  });
  it("draws nothing over a cover's picture: its name and its count stand under it, in tiffin's colours (CONTENT_BOUNDARY)", () => {
    const css = read('styles.css'), tsx = read('MineCovers.tsx');
    expect(css).not.toMatch(/\.cover::after/);
    expect(css).toMatch(/\.cover \{[^}]*display: flex; flex-direction: column;/);
    expect(css).toMatch(/\.cover-face \{[^}]*flex: 1;[^}]*border-radius/);
    for (const c of ['cover-name', 'cover-n']) expect(css).not.toMatch(new RegExp(`\\.${c} \\{[^}]*position: absolute`));
    expect(css).toMatch(/\.cover-name \{[^}]*color: var\(--t1\)/);
    expect(tsx).toMatch(/<i className="cover-face"[^>]*\/>\s*<span className="cover-tag">/);
  });
  it('puts the chapter sheet on the body, above the top bar it sat under in Mine', () => {
    expect(read('ChapterSheet.tsx')).toMatch(/return createPortal\(<div className="chapters"[\s\S]*<\/div>, document\.body\);/);
  });
});
