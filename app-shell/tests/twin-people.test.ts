import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { twinLets } from '../src/account/auth.js';

/*
 * C1 (security review 12-21): a twin lifts the house's limits for everyone on it (HOUSE_UNLIMITED = "*"), and anyone
 * with a Google account could sign in. TWIN_PEOPLE, a Worker secret the owner sets by hand, names who may; while it is
 * empty a twin stays open as it is. No address is written here or in git.
 */
const TWIN = 'https://staging.tiffin.club', PROD = 'https://app.tiffin.club';
const auth = readFileSync(new URL('../src/account/auth.ts', import.meta.url), 'utf8');

describe('who may sign in to a twin with Google', () => {
  it('anyone while TWIN_PEOPLE is empty, as before', () => {
    expect(twinLets({ APP_ORIGIN: TWIN }, 'a@example.com')).toBe(true);
    expect(twinLets({ APP_ORIGIN: TWIN, TWIN_PEOPLE: ' , ' }, 'a@example.com')).toBe(true);
  });
  it('only those on it once it names anyone, whatever the case or spaces', () => {
    const env = { APP_ORIGIN: TWIN, TWIN_PEOPLE: 'one@example.com, Two@Example.com' };
    expect(twinLets(env, 'one@example.com')).toBe(true);
    expect(twinLets(env, 'two@example.com ')).toBe(true);
    expect(twinLets(env, 'three@example.com')).toBe(false);
  });
  it('production lets anyone: the list is a twin\'s', () => {
    expect(twinLets({ APP_ORIGIN: PROD, TWIN_PEOPLE: 'one@example.com' }, 'three@example.com')).toBe(true);
  });
  it('is asked before anything of the person is kept, and the app says so politely', () => {
    expect(auth).toMatch(/async function arrive\([^)]*\): Promise<Response> \{\n[^\n]*\n\s+if \(!twinLets\(env, claims\.email\)\) return unfinished\(db, env, device, 'auth_error=NOT_INVITED'\);/);
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/arrival\.error === 'NOT_INVITED' \? 'This test space is open to invited people only'/);
  });
});
