import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a work laid across a wide window', () => {
  it('keeps the ways to the next one and the last in the row, off the work', () => {
    expect(css).toMatch(/\.app\[data-row\] \.reel-ways \{ top: var\(--head-y\); right: calc\(var\(--rim\) \+ 2 \* \(var\(--cell\) \+ 8px\)\); display: flex;/);
  });
});
describe('the drawer on a short screen', () => {
  it('has the names gone before they come to New, on any height of screen', () => {
    const fades = /^\.drawer-scroll \{[^}]*--under: linear-gradient\([^;]*transparent calc\(100% - var\(--safe-bottom\) - (\d+)px\)\)/m.exec(css), foot = /^\.drawer-foot \{[^}]*padding: 32px 20px max\((\d+)px/m.exec(css), tall = /^\.drawer-tools button \{ width: \d+px; height: (\d+)px/m.exec(css);
    expect(Number(fades?.[1])).toBeGreaterThanOrEqual(Number(foot?.[1]) + Number(tall?.[1]) - 4);
  });
});
