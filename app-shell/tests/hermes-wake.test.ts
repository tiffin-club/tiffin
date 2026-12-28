import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Connecting a Hermes is Profile → Hermes's (HermesConnect.tsx, owner spec 2026-12-13), no longer steps of the talk.
const sheet = readFileSync(new URL('../web/src/HermesConnect.tsx', import.meta.url), 'utf8');

describe('Profile → Hermes while a Hermes is being connected', () => {
  it('shows the line it asks to be copied, so “Copy” has something it copies', () => {
    expect(sheet).toContain('const install = `curl -fsSL');
    expect(sheet).toContain('<Command text="hermes gateway restart" />');
    expect(sheet).toMatch(/phase\.at === 'lost' && [^\n]*<Command text=\{install\} \/>/);
    // The copy is a tap on the card itself.
    expect(readFileSync(new URL('../web/src/Command.tsx', import.meta.url), 'utf8')).toMatch(/className="cmd-copy tap"[^\n]*navigator\.clipboard\?\.writeText\(text\)/);
  });
  it('keeps the camera and the four letters side by side, either one connects', () => {
    expect(sheet).toMatch(/<Scan onFound=\{scanned\} \/>/);
    expect(sheet).toMatch(/aria-label="Four letters"/);
  });
});
