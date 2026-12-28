import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { magazinesOf } from '../web/src/magazine.js';
import { addressOf, loungeAddress, loungeAt } from '../web/src/stand.js';

/* Review 12-23: turned to another work, the Lounge kept the bare address, and a reload led back to the first. */
describe('a reload opens the Lounge where it stood', () => {
  it('the address names the work turned to; a visitor who has turned nothing keeps the bare one', () => {
    expect(loungeAddress('pg_2', true)).toBe('/?at=pg_2');
    expect(loungeAddress('pg_2', false)).toBe('/');
    expect(loungeAddress(null, true)).toBe('/');
    expect(loungeAt('?at=pg_2')).toBe('pg_2');
  });
  it('is no link to a page: Focus and a link\'s arrival do not read it, and it carries no key', () => {
    expect(new URLSearchParams(loungeAddress('pg_2', true).slice(1)).get('p')).toBeNull();
    expect(loungeAt(addressOf('pg_2', 'page', 'k').slice(1))).toBeNull();
    expect(loungeAt('?at=<b>')).toBeNull();
  });
  it('the Lounge opens on it, in the middle of its tiffin too', () => {
    const made = (id: string, tr: string, made: number) => ({ id, tiffin: tr, tr, made });
    const [first] = magazinesOf([made('a', 'x', 1), made('b1', 'y', 1), made('b2', 'y', 2), made('b3', 'y', 3)], {}, 'b2');
    expect(first!.chapters[first!.at]!.id).toBe('b2');
  });
  it('the app holds it from the first load on, until they turn from it', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/const held = useRef<string \| null>\(stoodAt \?\? sharedPage\);/);
    expect(app).toMatch(/held\.current = stay\.current \?\? /);
    expect(app).toMatch(/: loungeAddress\(stand, turned\.current\);/);
  });
});
