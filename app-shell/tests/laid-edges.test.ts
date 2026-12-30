import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a work laid across a wide window', () => {
  it('keeps the ways to the next one and the last in the row, off the work', () => {
    expect(css).toMatch(/\.app\[data-row\] \.reel-ways \{ top: var\(--head-y\); right: calc\(var\(--rim\) \+ 2 \* \(var\(--cell\) \+ 8px\)\); display: flex;/);
  });
});
describe('the drawer on a short screen', () => {
  it('is solid behind New, where the names run under it', () => {
    expect(css).toMatch(/@media \(max-height: 500px\) \{ \.drawer-foot \{[^}]*var\(--paper\) 20%/);
  });
});
