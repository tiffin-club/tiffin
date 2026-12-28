import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* An empty Mine: one card of the size of a first work, with Connect in it, on every width (it was a bar on a phone and a stack in the middle elsewhere). */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = /^\.covers > \.first \{([^}]*)\}/m.exec(css)?.[1] ?? '';

describe('Mine with nothing in it', () => {
  it('is one empty card the size of the Lounge\'s first work, clear of the header and the home bar', () => {
    expect(rule).toMatch(/inset: calc\(var\(--safe-top\) \+ 100px\) 16px auto;/);
    expect(rule).toMatch(/height: min\(496px, 100% - var\(--safe-top\) - var\(--safe-bottom\) - 116px\);/);
    expect(rule).toMatch(/border: 1px dashed/);
    expect(css).toMatch(/^\.covers > \.first :is\(\.first-stack, \.first-ask\) \{ display: none; \}/m);
  });
  it('is the last word on it at any width: no media query draws it another way after', () => {
    expect(css.lastIndexOf('.covers > .first,')).toBeLessThan(css.search(/^\.covers > \.first \{/m));
  });
});
