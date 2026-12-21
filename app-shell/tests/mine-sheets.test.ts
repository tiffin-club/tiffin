import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Mine\'s covers', () => {
  it("draws nothing over a cover's picture: its name and its count stand under it, in tiffin's colours (CONTENT_BOUNDARY)", () => {
    const css = read('styles.css'), tsx = read('MineCovers.tsx');
    expect(css).not.toMatch(/\.cover::after/);
    expect(css).toMatch(/\.cover \{[^}]*display: flex; flex-direction: column;/);
    expect(css).toMatch(/\.cover-face \{[^}]*flex: 1;[^}]*border-radius/);
    for (const c of ['cover-name', 'cover-n']) expect(css).not.toMatch(new RegExp(`\\.${c} \\{[^}]*position: absolute`));
    expect(css).toMatch(/\.cover-name \{[^}]*color: var\(--t1\)/);
    expect(tsx).toMatch(/<i className="cover-face"[^>]*>[^\n]*<\/i>\s*<span className="cover-tag">/);
  });
  it('puts the chapter sheet on the body, above the top bar it sat under in Mine', () => {
    expect(read('ChapterSheet.tsx')).toMatch(/return createPortal\(<div className="chapters"[\s\S]*<\/div>, document\.body\);/);
  });
});
