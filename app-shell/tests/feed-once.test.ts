import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-12 (audit 12-21): signed in, the Lounge and Mine feeds were each asked twice: once before /api/me answered, again after.
describe('the feeds are asked once', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('waits for who is here, answered or failed', () => {
    expect(app).toMatch(/\.catch\(\(\) => undefined\)\.finally\(\(\) => setAsked\(true\)\);/);
    expect(app).toMatch(/if \(!landed \|\| !asked\) return;/);
  });
  it('asks Mine only for someone signed in', () => {
    expect(app).toMatch(/me\?\.person \? feed\('mine'\)\.catch\(\(\) => null\) : Promise\.resolve\(\[\]\)/);
  });
});
