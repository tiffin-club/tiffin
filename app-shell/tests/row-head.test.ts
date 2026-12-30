import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

/* On a wide screen Back and the hand keep their height as a work is made big. */
describe('the buttons over a work made big', () => {
  it('stand where they stood on a wide screen', () => {
    expect(css).toContain("@media (min-width: 700px) and (min-height: 600px) and (min-aspect-ratio: 1001/1000) { .app[data-row] { --head-y: max(var(--safe-top), 28px); } }");
  });
});
