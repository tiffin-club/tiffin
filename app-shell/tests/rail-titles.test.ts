import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-16 (usability audit 12-21): the rail's icons had no name a mouse could find; only the fork button had a title.
const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');

describe('the rail', () => {
  it('names every button on hover by the words its aria-label gives', () => {
    const buttons = rail.match(/<button className="tap"[^>]*>/g) ?? [];
    expect(buttons.length).toBeGreaterThanOrEqual(8);
    for (const b of buttons) {
      const label = b.match(/aria-label=(\{[^}]*\}|"[^"]*")/)?.[1];
      expect(b, b).toContain(`title=${label}`);
    }
  });
});
