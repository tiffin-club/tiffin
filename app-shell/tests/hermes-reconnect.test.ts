import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');

describe('the Hermes page after the last one is let go', () => {
  it('still holds a way to connect, outside the list of seats, so it is never blank', () => {
    const extras = readFileSync(new URL('../web/src/Extras.tsx', import.meta.url), 'utf8'), page = extras.slice(extras.indexOf('function HermesPage'));
    expect(page).toMatch(/<HermesConnect link=\{link\} onSeated=\{onSeated\} \/>/);
    expect(page.indexOf('<HermesConnect')).toBeGreaterThan(page.indexOf('seats.length'));
  });
  it('is always in the profile, seats or none, so a first connection starts there', () => {
    expect(profile).toMatch(/<Row icon=\{<HermesMark size=\{22\} \/>\} label="Hermes" value=\{p\.hermes\?\.seats/);
  });
});
