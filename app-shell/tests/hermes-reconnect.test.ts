import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const profile = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the Hermes page after the last one is let go', () => {
  it('still holds a way to connect, outside the list of seats, so it is never blank', () => {
    const page = profile.slice(profile.indexOf('function HermesPage'), profile.indexOf('/** One row of a group'));
    expect(page).toMatch(/<Row label="Connect" onClick=\{onOn\} \/>/);
    expect(page.indexOf('<Row label="Connect"')).toBeGreaterThan(page.indexOf('hermes.seats.length > 0'));
    expect(page).not.toMatch(/seats\.length > 0 && [\s\S]*Row label="Connect"[\s\S]*<\/div>}\s*<\/>/);
  });
  it('opens the talk at the QR step, the one a first connection uses', () => {
    expect(app).toMatch(/onHermesOn=\{\(\) => \{ setProfile\(false\); begin\('hermes'\); \}\}/);
  });
});
