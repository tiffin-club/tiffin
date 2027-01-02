import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => css.split('\n').find((l) => l.startsWith(`  ${sel} {`)) ?? '';

/* The wide Lounge: every card is a golden or a silver shape of its own width, the first large with two beside it. */
describe('the wide Lounge', () => {
  it('hangs the first large and two beside it, each a golden shape', () => {
    expect(rule('.work:first-child .slot[data-lead]')).toContain('/ 1.618)');
    for (const n of [2, 3]) expect(rule(`.work:nth-child(${n})`)).toMatch(/\/ 1\.618\).*grid-column: 9 \/ 13/);
  });
  it('gives every card after a height from its own width, golden or silver', () => {
    for (let n = 4; n <= 11; n++) expect(rule(`.work:nth-child(9n+${n})`)).toMatch(/var\(--col\).*\/ (1\.618|1\.414|\.707)\)/);
  });
});
describe('what follows the app and the screen', () => {
  it('ends the first card above the fold on a short screen', () => {
    expect(css).toMatch(/@media \(max-height: 500px\) \{ \.work:first-child \.slot\[data-lead\] \{ --tall: min\(.*calc\(100dvh - 120px\)\); \} \}/);
  });
  it('takes the cloth\'s colours from the app\'s look, not the device\'s', () => {
    expect(css).toContain(":root[data-look='light'] .good { --cloth0: #fff;");
    expect(css).not.toMatch(/prefers-color-scheme: dark\) \{ \.good/);
  });
});
