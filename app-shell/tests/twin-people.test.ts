import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { twinLets } from '../src/account/auth.js';

/*
 * TWIN_PEOPLE names who may sign in to a twin with Google; with no name in it a twin is open, as before. No address is
 * written here or in git.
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
  it('is asked before anything of the person is kept', () => {
    expect(auth).toMatch(/async function arrive\([^)]*\): Promise<Response> \{\n[^\n]*\n\s+if \(!\(await letsIn\(db, env, claims\.email\)\)\) \{/);
  });
});
