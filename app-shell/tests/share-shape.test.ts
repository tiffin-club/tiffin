import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-3 (audit 12-21): Share seemed to do nothing. The rail now says it went by shape: Share turns into a check for a moment.
describe('Share answers by shape', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
  it('marks the page whose link went, for a moment', () => {
    expect(app).toMatch(/if \(done === 'copied' \|\| done === 'shared'\) \{ const id = page\.id; setShared\(id\); window\.setTimeout\(\(\) => setShared\(\(x\) => \(x === id \? null : x\)\), SHARED_MS\); \}/);
    expect(app).toMatch(/export const SHARED_MS = 1600;/);
    expect(app.match(/shared=\{shared === page\.id\}/g)?.length).toBe(2);
  });
  it('draws the check in Share\'s place', () => {
    expect(rail).toMatch(/\{shared \? <Check \/> : <Share size=\{26\} \/>\}/);
  });
});
