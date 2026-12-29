import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

/*
 * `npm run check` reads the tests in two parts: with the server's types (tsconfig.json), which takes every test it does not
 * leave out, and with the screen's (tsconfig.web-tests.json), which takes those it names. One left out here and not named there
 * would be run and never checked.
 */
const root = new URL('../', import.meta.url);
const config = (name: string) => JSON.parse(readFileSync(new URL(name, root), 'utf8')) as { include: string[]; exclude?: string[] };

describe('every test is checked for its types', () => {
  const left = config('tsconfig.json').exclude ?? [];
  const taken = config('tsconfig.web-tests.json').include.filter((f) => f.startsWith('tests/'));
  it('a test the server\'s check leaves out is in the screen\'s', () => {
    expect(left.filter((f) => !taken.includes(f))).toEqual([]);
  });
  it('and none is in both', () => {
    expect(taken.filter((f) => !left.includes(f))).toEqual([]);
    expect(config('tsconfig.web.json').include.filter((f) => f.startsWith('tests/'))).toEqual([]);
  });
  it('each one named is there', () => {
    expect(taken.filter((f) => !existsSync(new URL(f, root)))).toEqual([]);
    expect(readdirSync(new URL('tests/', root)).filter((f) => f.endsWith('.test.tsx'))).toEqual([]);
  });
});
