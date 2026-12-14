import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('answer chips', () => {
  it('are three at most, on one line, lower than the reply line', () => {
    expect(curtain).toContain('now.choices.slice(0, 3)');
    const rule = css.match(/\.choices \.btn \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/height: 30px/);
    expect(css).toMatch(/\.choices \{ flex-wrap: nowrap;/);
  });
});
