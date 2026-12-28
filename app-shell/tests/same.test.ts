import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { same } from '../src/safety/same.js';

/*
 * The constant-time comparison (security audit 12-23): an upload's key, a test key and a page's link are compared with
 * it, so how far a guess got right does not show in the time it takes.
 */
describe('same', () => {
  it('is true only for two equal strings, whatever their length or where they first differ', () => {
    expect(same('', '')).toBe(true);
    expect(same('a'.repeat(64), 'a'.repeat(64))).toBe(true);
    expect(same('a'.repeat(64), 'a'.repeat(63))).toBe(false);
    expect(same('a'.repeat(64), 'a'.repeat(65))).toBe(false);
    expect(same('a'.repeat(64), 'a'.repeat(63) + 'b')).toBe(false);
    expect(same('a'.repeat(64), 'b' + 'a'.repeat(63))).toBe(false);
    expect(same('', 'a')).toBe(false);
  });
  it('is written once: no other file of the server walks two strings with a comparison of its own', () => {
    const src = new URL('../src/', import.meta.url);
    const own = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && /charCodeAt\(i\)[^;\n]*\^/.test(readFileSync(new URL(f, src), 'utf8')));
    expect(own).toEqual(['safety/same.ts']);
  });
});
