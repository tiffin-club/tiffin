import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P0-5 (usability audit 12-21): on a 1920 screen Profile > AI apps sat at x=24 while every other Profile page was centred.
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => css.match(new RegExp(`\\n${sel.replace(/[.*]/g, (c) => '\\' + c)} \\{([^}]*)\\}`))?.[1] ?? '';

describe('Profile > AI apps', () => {
  it('keeps the column\'s centring: it sets only its block margins', () => {
    expect(rule('.pf-body > *')).toMatch(/margin-inline: auto/);
    expect(rule('.linkup')).toMatch(/margin-block: 4px 8px/);
    expect(rule('.linkup')).not.toMatch(/(^|;)\s*margin:/);
  });
  it('reads at the Profile pages\' size, 16 px or more, with 44 px taps', () => {
    expect(rule('.pair')).toMatch(/font-size: var\(--fs-4\)/);
    expect(rule('.pair-do')).toMatch(/width: 44px; height: 44px/);
    expect(rule('.setting .cmd-copy')).toMatch(/width: 44px; height: 44px/);
  });
});
