import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P2-17 (audit 2): on the Lounge, the logo did nothing; it now goes back to the first card, as a feed's logo goes to the top.
describe('the logo leads home', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('lays the Lounge again from its first card when it is already there', () => {
    expect(app).toMatch(/const onMark = \(\): void => \{ if \(tab === 'lounge' && !focused\) \{ setHome\(\(h\) => h \+ 1\); setOpening\(false\); \} setReel\(null\); setFocused\(null\); setTab\('lounge'\); \};/);
    expect(app).toMatch(/<Strip key=\{home\} /);
  });
});
