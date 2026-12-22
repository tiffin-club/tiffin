import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* Mine on a computer and a tablet (12-22): empty, it was a blank screen with a bar at its foot; full, a long name made its card wider than the rest. */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('Mine with room to spare', () => {
  it('stands its first question in the middle from 720 px, and leaves the phone its bar', () => {
    const wide = /@media \(min-width: 720px\) \{\n {2}\.covers > \.first, \.strip > \.first \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(wide).toMatch(/inset: 0;/);
    expect(wide).toMatch(/flex-direction: column; justify-content: center;/);
    expect(css).toMatch(/^\.first \{ position: absolute;[^}]*bottom: var\(--safe-bottom\); height: 60px;/m);
  });
  it('gives every card on a shelf one shape, whatever its name', () => {
    expect(css).toMatch(/\.mshelf-row > \.cover \{[^}]*min-width: 0; aspect-ratio: 0\.7;/);
  });
});
