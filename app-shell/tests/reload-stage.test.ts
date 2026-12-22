import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { addressOf, staysOn } from '../web/src/stand.js';

/*
 * QA 12-12 (staging, external sign-in) and QA #628 §1 (`?p=` ignored, 4 tries): a reload lost the page on stage, and an address naming a page of the other tab left the stage where it was.
 */

describe('a reload gives back what was on stage', () => {
  it('the address names the page on stage; the gallery, or nothing, is the bare address', () => {
    expect(addressOf('pg_2', 'page')).toBe('/?p=pg_2');
    expect(addressOf('pg_2', null)).toBe('/?p=pg_2');
    expect(addressOf('pg_2', 'gallery')).toBe('/');
    expect(addressOf(undefined, 'page')).toBe('/');
  });
  it('a list asked for again keeps the page that was on stage, not the first (the second ask comes once who is signed in is known)', () => {
    const ids = ['pg_0', 'pg_1', 'pg_2'];
    expect(staysOn(ids, null, 'pg_2', null)).toBe(2);
    expect(staysOn(ids, 'pg_1', 'pg_2', null)).toBe(-1);
    expect(staysOn(ids, null, 'pg_2', 0)).toBe(-1);
    expect(staysOn(ids, null, 'pg_9', null)).toBe(-1);
    expect(staysOn(ids, null, undefined, null)).toBe(-1);
  });
  it('the app asks for the pages again with the page it was told to open still wanted, until it is found', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    // The strip asks for both shelves at once (owner 2026-12-19): the page stays wanted until they are in, then opens in Focus.
    expect(app).toMatch(/const wanted = useRef<string \| null>\(sharedPage\);/);
    expect(app).toMatch(/if \(!loaded\) return;\s*const want = wanted\.current;/);
    // Only the last ask's answer is put on the strip.
    expect(app).toMatch(/if \(!on\) return;/);
  });
});

describe('only the feed asked last is put on stage (#633)', async () => {
  const { lastAsk } = await import('../web/src/stand.js');
  it('an answer to an older ask is dropped once a newer one is made, whichever comes back first', () => {
    const feeds = lastAsk();
    const first = feeds.ask();
    expect(first()).toBe(true);
    const second = feeds.ask();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });
});
