import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { googleLike, likeBack, liking } from '../web/src/fork.js';

// P1-17 (audit 12-21, review M3): Like signed out opens a small sign-in sheet, not the agents' curtain, and the like is kept after.
describe('Like signed out', () => {
  it('goes to sign in and comes back to the page with the like asked for', () => {
    expect(likeBack('pg_471e0h6h5o6b0u2k4v')).toBe('/?p=pg_471e0h6h5o6b0u2k4v&like=1');
    expect(googleLike('pg_471e0h6h5o6b0u2k4v')).toBe('/auth/google/start?then=' + encodeURIComponent('/?p=pg_471e0h6h5o6b0u2k4v&like=1'));
    expect(liking('?p=pg_471e0h6h5o6b0u2k4v&like=1')).toBe('pg_471e0h6h5o6b0u2k4v');
    expect(liking('?p=pg_471e0h6h5o6b0u2k4v&mine=1')).toBeNull();
    expect(liking('?p=weather&like=1')).toBeNull();
  });
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
  it('opens the sheet for a like, the curtain for anything else', () => {
    expect(app).toMatch(/if \(!me\?\.person\) \{ setMore\(false\); if \(kind === 'like' && yes && page\.id\.startsWith\('pg_'\)\) setLikeFor\(page\.id\); else begin\('hello'\); return; \}/);
    expect(app).toMatch(/\{likeFor && <LikeSignIn google=/);
  });
  it('keeps the like once they land signed in', () => {
    expect(app).toMatch(/if \(!likedIn \|\| likedBack\.current \|\| !me\?\.person\) return;[\s\S]{0,300}api\.mark\(likedIn, 'like', true, likedIn === sharedPage \? sharedKey : null\)/);
  });
  it('asks only one thing: the heart and one sign-in, no sentence', () => {
    const sheet = readFileSync(new URL('../web/src/LikeSignIn.tsx', import.meta.url), 'utf8');
    expect(sheet).toMatch(/<Heart on size=\{32\} \/>/);
    expect(sheet).not.toMatch(/<p\b|<small\b/);
  });
});
