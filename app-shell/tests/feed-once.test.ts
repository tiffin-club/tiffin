import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// P1-12 (audit 12-21): signed in, the Lounge and Mine feeds were each asked twice: once before /api/me answered, again after.
describe('the feeds are asked once', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('waits for who is here, answered or failed', () => {
    expect(app).toMatch(/asker\(api\.me, \(m\) => onWho\.current\(m\), \(\) => setAsked\(true\)\)/);
    expect(app).toMatch(/onWho\.current = \(m\) => \{\n    setMe\(.*\); setAsked\(true\);/);
    expect(app).toMatch(/if \(!landed \|\| !asked \|\| unknown\) return;/);
  });
  it('asks Mine only for someone signed in', () => {
    expect(app).toMatch(/me\?\.person \? \(was\?\.mine \?\? feed\('mine'\)\)\.catch\(\(\) => null\) : Promise\.resolve\(\[\]\)/);
  });
  it('takes what was asked for beside who is here, and asks anew only without it', () => {
    expect(app).toMatch(/const was = lists\.take\(\);\n    void Promise\.all\(\[me\?\.person \? \(was\?\.mine/); expect(app.match(/lists\.start\(\)/g)).toHaveLength(1);
  });
});
