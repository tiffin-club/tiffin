import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

// P1-9 (audit 12-21): Profile's "Mine 2" listed two old store tiffins (Mejuri Inc, YARN-A) from /api/mine, nothing to do
// with the 60 covers in Mine. Profile's Mine is now Mine's own covers, from the same request, and a card plays as a cover does.
describe("Profile's Mine", () => {
  it('counts and shows the covers Mine shows, not the old store tiffins', () => {
    const tsx = read('Profile.tsx');
    expect(tsx).not.toMatch(/api\.mine\(\)/);
    expect(tsx).toMatch(/const mine = \[\.\.\.p\.covers\]\.sort\(\(a, b\) => b\.latest - a\.latest\)\.map\(/);
    expect(tsx).toMatch(/<Shelf name="Mine" n=\{mine\.length\} list=\{mine\} onAll=\{p\.onMine\}>/);
    expect(tsx).toMatch(/go: \(\) => p\.onCover\(c\)/);
  });
  it('is handed the covers App already holds, and a card plays the page its cover shows', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/<Profile [\s\S]*covers=\{covers\}/);
    expect(app).toMatch(/onCover=\{\(c\) => \{ setProfile\(false\); atHome\(\); playCover\(c\); \}\}/);
  });
});
