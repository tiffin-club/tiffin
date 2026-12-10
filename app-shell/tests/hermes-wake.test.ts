import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const step = (k: string): string => app.match(new RegExp(`'?${k}'?: \\{ [^\\n]*`))?.[0] ?? '';

describe('the talk while a Hermes is being connected', () => {
  it('shows the line it asks to be copied, so “Copy” has something it copies', () => {
    expect(step('hermes')).toContain('command: `curl -fsSL');
    expect(step('hermes-wake')).toContain("command: 'hermes gateway restart'");
    expect(step('hermes-lost')).toContain('command: `curl -fsSL');
    // The copy is a tap on the card, not a button of its own beside Later.
    for (const k of ['hermes', 'hermes-wake', 'hermes-lost']) { expect(step(k)).not.toContain("label: 'Copy'"); expect(step(k)).not.toContain('Copy the line'); }
  });
  it('keeps the message field while it waits for the gateway', () => {
    expect(step('hermes-wake')).toContain("ask: 'How may I help?'");
  });
  it('keeps it when the gateway never came, so the person can still ask something while the line is shown', () => {
    expect(step('hermes-lost')).toContain("ask: 'How may I help?'");
  });
});
