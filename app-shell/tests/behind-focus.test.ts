import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Audit 2 P2-2, P2-3: Tab in Focus fell through to the feed behind; the closed curtain's talk stayed in the accessibility tree.
describe('what is out of reach', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
  it('puts the feed behind Focus out of reach', () => {
    // Out of reach unless Focus holds the Lounge's own frame of its page, which stands in the Lounge (focus-goes-on.test.ts).
    expect(app).toMatch(/<div className="cube" inert=\{\(focus && !taken\) \|\| undefined\}/);
  });
  it('hides the closed curtain\'s talk, keeping the way to open it', () => {
    expect(curtain).toMatch(/className="curtain-body"[^>]*aria-hidden=\{state === 'closed' \|\| undefined\} inert=\{state === 'closed' \|\| undefined\}/);
    expect(curtain).toMatch(/className="peek-hit"[^>]*aria-label="Open"/);
  });
});
