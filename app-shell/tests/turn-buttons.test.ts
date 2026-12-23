import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* The Lounge on a computer turned by the wheel or the keys alone, and nothing on the screen said there was a next work (12-22). */
const read = (p: string): string => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');
const leaves = read('Leaves.tsx'), strip = read('Strip.tsx'), css = read('styles.css');

describe('the Lounge turned with a mouse', () => {
  it('has a button each way for its works and for a work\'s chapters, on the one on stage alone', () => {
    expect(strip).toMatch(/way="down".*? named="work"/);
    expect(strip).toMatch(/way="across".*? named="chapter"/);
    expect(leaves).toMatch(/\{named && n > 1 && parent === 0 && <span className="turns"/);
    expect(leaves).toMatch(/aria-label=\{`\$\{word\} \$\{named\}`\}/);
    expect(leaves).toMatch(/disabled=\{end\}/);
  });
  it('a press on one never begins a drag, and each press turns one, a turn still settling or not', () => {
    expect(leaves).toMatch(/className="turns" data-way=\{way\} onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}/);
    expect(leaves).toMatch(/onClick=\{\(\) => go\(d\)\}/);
  });
  it('are 44 px, shown for a mouse alone, and away in Focus', () => {
    expect(css).toMatch(/^\.turns \{[^}]*display: none;/m);
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\) and \(min-width: 720px\) \{ \.turns \{ display: flex; \}/);
    expect(css).toMatch(/\.turns button \{ width: 44px; height: 44px;/);
    expect(css).toMatch(/\.app\[data-focus\] \.turns \{ display: none; \}/);
  });
  it('step to the left of the work\'s rail while it is up, clear of it by 16 px', () => {
    const rail = 48 + 16; // the rail's width and its place from the edge (`.rail`), the pill 16 px from the edge itself
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.rail \{ right: 16px;/);
    expect(css).toMatch(new RegExp(`\\.app:has\\(\\.rail\\) \\.turns\\[data-way='down'\\] \\{ translate: -${rail}px -50%; \\}`));
  });
});
