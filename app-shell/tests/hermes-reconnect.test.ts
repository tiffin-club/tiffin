import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the Hermes page after the last one is let go', () => {
  it('still holds a way to connect, outside the list of seats, so it is never blank', () => {
    const extras = readFileSync(new URL('../web/src/Extras.tsx', import.meta.url), 'utf8'), page = extras.slice(extras.indexOf('function HermesPage'));
    expect(page).toMatch(/<HermesConnect link=\{link\} onSeated=\{onSeated\} \/>/);
    expect(page.indexOf('<HermesConnect')).toBeGreaterThan(page.indexOf('seats.length'));
  });
});
