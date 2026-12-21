import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { initialOf } from '../web/src/initial.js';

// P1-18 (usability audit 12-21): both starters showed a plain black square.
describe('a template with no picture yet', () => {
  it('shows its title\'s first letter on its colour, so two can be told apart', () => {
    expect(initialOf('Match day board')).toBe('M');
    expect(initialOf('  weekly tide table')).toBe('W');
    expect(initialOf('곳간')).toBe('곳');
    expect(initialOf('')).toBe('·');
    const tpl = readFileSync(new URL('../web/src/Templates.tsx', import.meta.url), 'utf8');
    expect(tpl).toMatch(/<i className="trash-swatch tpl-type" style=\{\{ background: s\.color \}\}>\{initialOf\(s\.title\)\}<\/i>/);
  });
});
