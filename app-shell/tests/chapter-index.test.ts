import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-6 (usability audit 12-21): a 12-chapter sheet was a 3,800 px strip with no way to jump; each card said only its number.
const sheet = readFileSync(new URL('../web/src/ChapterSheet.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a tiffin\'s chapters', () => {
  it('are numbered in a row, each a tap that opens that chapter', () => {
    expect(sheet).toMatch(/<nav className="chapters-index" aria-label="Chapters by number">/);
    expect(sheet).toMatch(/aria-current=\{c\.id === on \? 'true' : undefined\} onClick=\{\(\) => onOpen\(sheet\.chapters, c\.id\)\}>\{i \+ 1\}<\/button>/);
    expect(sheet).toMatch(/sheet\.chapters\.length > 2 &&/);
  });
  it('says on each card where it stands, as 3 / 12', () => {
    expect(sheet).toMatch(/<span className="chapter-n">\{i \+ 1\} \/ \{sheet\.chapters\.length\}<\/span>/);
  });
  it('keeps a card narrower than a 390 px screen, and the row clear of the ✕', () => {
    expect(css).toMatch(/\.chapter \{[^}]*width: min\(62vw, 320px, calc\(100vw - 48px\)\)/);
    expect(css).toMatch(/\.chapters-index \{[^}]*left: 64px;/);
  });
});
