import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

/* An empty Lounge's words and Connect stand over the bar, not under it. */
describe('the way in of an empty Lounge', () => {
  it('stands above the bar', () => {
    expect(css.split('\n').find((l) => l.startsWith('.first { position: absolute'))).toContain('bottom: calc(var(--safe-bottom) + 96px)');
  });
});
