import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Audit 2 P2-2, P2-3: Tab in Focus fell through to the feed behind; the closed curtain's talk stayed in the accessibility tree.
describe('what is out of reach', () => {
  const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
  it('hides the closed curtain\'s talk, keeping the way to open it', () => {
    expect(curtain).toMatch(/className="curtain-body"[^>]*aria-hidden=\{state === 'closed' \|\| undefined\} inert=\{state === 'closed' \|\| undefined\}/);
    expect(curtain).toMatch(/className="peek-hit"[^>]*aria-label="Open"/);
  });
});
