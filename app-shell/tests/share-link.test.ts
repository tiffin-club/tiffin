import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { linkedOf } from '../web/src/reach.js';

const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

/* Owner 12-13: a copied link must show its page, to whoever opens it (page.test.ts holds what the server tells). */
describe('a page a link names, that no feed brought', () => {
  it('is the opener\'s own, or someone else\'s to see, or gone', () => {
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', color: '#123', title: 'Tide' }, own: { tiffin: 'Sea', color: '#123', title: 'Tide' } }))
      .toEqual({ page: { id: 'pg_a', title: 'Tide', tiffin: 'Sea', color: '#123', likes: 0 }, own: true });
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', color: '#123', title: 'Tide' } }))
      .toEqual({ page: { id: 'pg_a', title: 'Tide', tiffin: 'Sea', color: '#123', likes: 0 }, own: false });
    expect(linkedOf('pg_a', null)).toBeNull();
    expect(linkedOf('pg_a', { error: 'NOT_FOUND' })).toBeNull();
  });
  it('someone else\'s opens in the Lounge, never in the opener\'s Mine; their own in Mine', () => {
    expect(app).toMatch(/if \(a && 'page' in a\) named\.current = \{ page: a\.page, own: a\.own \};/);
    expect(app).toMatch(/setMine\(stand\(m \?\? \[\], true\)\); setLounge\(\(was\) => stand\(ordered \?\? was, false\)\);/);
  });
  it('a person\'s page is talked about while it is in the Lounge, and nowhere else (owner 12-22)', () => {
    expect(app).toMatch(/const commentable = page && \(page\.id\.startsWith\('pg_'\) \? inLounge : /);
  });
  it('a link to a page that is gone says so, instead of landing on another page without a word', () => {
    expect(app).toMatch(/if \(!line\.some\(\(p\) => p\.id === want\)\) \{ notify\(\{ title: 'That page is gone' \}\); lift\.current\?\.now\(\); return; \}/);
  });
});

/* Owner 12-17: a page in Mine is its owner's; the link they share carries its key (src/page/link.ts). */
describe('a shared link carries the page\'s key', () => {
  it('the address, the share and the frame name the key where the page has one', async () => {
    const { addressOf, linkOf } = await import('../web/src/stand.js');
    expect(linkOf('https://x', { id: 'pg_a', key: 'abc.def' })).toBe('https://x/?p=pg_a&k=abc.def');
    expect(linkOf('https://x', { id: 'pg_a' })).toBe('https://x/?p=pg_a');
    expect(addressOf('pg_a', 'page', 'abc.def')).toBe('/?p=pg_a&k=abc.def');
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', color: '#123', title: 'Tide' } }, 'abc.def')?.page.key).toBe('abc.def');
    expect(app).toMatch(/const url = linkOf\(location\.origin, page\);/);
    expect(app).toMatch(/arrive\(sharedPage, sharedKey\)/);
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).toMatch(/playSrc\(p\.id, p\.key, now, versionOf\(p\)\)/);
  });
});
