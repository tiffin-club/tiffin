import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('the empty Lounge on a phone on its side', () => {
  it('stands under the bar at the top', () => {
    expect(css).toMatch(/max-height: 500px\) \{ \.strip > \.first \{ padding-top: calc\(var\(--safe-top\) \+ 72px\);/);
  });
});
